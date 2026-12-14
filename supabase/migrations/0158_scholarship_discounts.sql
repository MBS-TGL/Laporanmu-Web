-- Integrasi beasiswa ke tagihan.
--
-- 1. spp_components.category: membedakan SPP dari biaya lain, supaya beasiswa
--    bertarget "spp" hanya memotong komponen SPP.
-- 2. spp_obligations.gross_amount / discount_amount: menyimpan nilai dasar dan
--    potongan beasiswa. `amount` tetap menjadi nilai bersih yang ditagih.
--
-- Trigger menjaga invariant amount = gross_amount - discount_amount, termasuk
-- untuk klien lama yang hanya mengirim `amount`.

begin;

-- ------------------------------------------------------------
-- 1. Kategori komponen biaya
-- ------------------------------------------------------------
alter table public.spp_components
  add column if not exists category text not null default 'other';

alter table public.spp_components drop constraint if exists spp_components_category_check;
alter table public.spp_components
  add constraint spp_components_category_check
  check (category in ('spp', 'building', 'uniform', 'activity', 'other'));

-- Backfill konservatif: hanya baris yang masih 'other'. Pemilik bisa
-- mengoreksi kategori lewat form komponen.
update public.spp_components
set category = case
  when lower(name) like '%spp%' then 'spp'
  when lower(name) like '%gedung%' or lower(name) like '%dsp%' then 'building'
  when lower(name) like '%seragam%' then 'uniform'
  when lower(name) like '%kegiatan%' then 'activity'
  else category
end
where category = 'other';

-- ------------------------------------------------------------
-- 2. Nilai dasar dan potongan pada kewajiban
-- ------------------------------------------------------------
alter table public.spp_obligations
  add column if not exists gross_amount numeric(12,0),
  add column if not exists discount_amount numeric(12,0) not null default 0;

update public.spp_obligations
set gross_amount = amount
where gross_amount is null;

alter table public.spp_obligations alter column gross_amount set not null;

create or replace function public.sync_spp_obligation_amounts()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.gross_amount is null then
    new.gross_amount := new.amount;
  end if;
  new.discount_amount := coalesce(new.discount_amount, 0);
  new.amount := new.gross_amount - new.discount_amount;
  return new;
end;
$$;

drop trigger if exists trg_spp_obligation_amounts on public.spp_obligations;
create trigger trg_spp_obligation_amounts
  before insert or update on public.spp_obligations
  for each row execute function public.sync_spp_obligation_amounts();

alter table public.spp_obligations drop constraint if exists spp_obligations_amounts_check;
alter table public.spp_obligations
  add constraint spp_obligations_amounts_check
  check (
    gross_amount >= 0
    and discount_amount >= 0
    and discount_amount <= gross_amount
  );

commit;
