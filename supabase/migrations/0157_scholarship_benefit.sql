-- Beasiswa tidak selalu berupa nominal rupiah. Tiga bentuk yang dipakai:
--   nominal  -> amount = rupiah (potongan langsung)
--   percent  -> amount = 0..100 (persentase dari target)
--   full     -> gratis semua, amount = 0
-- `discount_target` membedakan potongan untuk semua biaya atau khusus SPP.
--
-- Catatan batas: tabel ini masih pencatatan. Modul Biaya & Tagihan belum
-- membaca beasiswa untuk memotong kewajiban SPP; integrasi itu pekerjaan lain.

begin;

alter table public.scholarships
  add column if not exists benefit_kind text not null default 'nominal',
  add column if not exists discount_target text not null default 'all';

alter table public.scholarships drop constraint if exists scholarships_benefit_kind_check;
alter table public.scholarships
  add constraint scholarships_benefit_kind_check
  check (benefit_kind in ('nominal', 'percent', 'full'));

alter table public.scholarships drop constraint if exists scholarships_discount_target_check;
alter table public.scholarships
  add constraint scholarships_discount_target_check
  check (discount_target in ('all', 'spp'));

alter table public.scholarships drop constraint if exists scholarships_amount_nonnegative_check;
alter table public.scholarships
  add constraint scholarships_amount_nonnegative_check
  check (amount >= 0);

alter table public.scholarships drop constraint if exists scholarships_percent_range_check;
alter table public.scholarships
  add constraint scholarships_percent_range_check
  check (benefit_kind <> 'percent' or amount <= 100);

alter table public.scholarships drop constraint if exists scholarships_full_zero_check;
alter table public.scholarships
  add constraint scholarships_full_zero_check
  check (benefit_kind <> 'full' or amount = 0);

commit;
