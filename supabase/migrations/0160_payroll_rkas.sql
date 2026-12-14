-- ============================================================
-- 0160: payroll → RKAS
--
--   payroll_runs.rkas_item_id
--   Saat periode difinalkan, total bersih komponen gaji menambah
--   realisasi mata anggaran. Saat dibuka kembali, realisasi dikurangi.
-- ============================================================

begin;

alter table public.payroll_runs
  add column if not exists rkas_item_id uuid
    references public.rkas_items (id) on delete set null;

create or replace function public.guard_payroll_run()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_total numeric(14, 2);
begin
  if old.status = 'final' and new.status = 'draft' then
    select role::text into v_role from public.profiles where id = auth.uid();
    if v_role is null or v_role not in ('developer', 'admin') then
      raise exception 'Hanya admin atau developer yang boleh membuka periode final';
    end if;
  end if;

  if old.status = 'final' and new.rkas_item_id is distinct from old.rkas_item_id then
    raise exception 'Mata anggaran periode final tidak bisa diubah — buka periode dulu';
  end if;

  if new.status = 'final' and old.status is distinct from 'final' then
    new.finalized_at := now();
    new.finalized_by := auth.uid();

    if new.rkas_item_id is not null then
      select coalesce(sum(base_amount + allowances - deductions), 0)
        into v_total
        from public.payroll_items
       where run_id = new.id and deleted_at is null;

      if v_total > 0 then
        update public.rkas_items
           set realized_amount = realized_amount + v_total
         where id = new.rkas_item_id;
      end if;
    end if;
  elsif new.status = 'draft' then
    if old.status = 'final' and old.rkas_item_id is not null then
      select coalesce(sum(base_amount + allowances - deductions), 0)
        into v_total
        from public.payroll_items
       where run_id = old.id and deleted_at is null;

      if v_total > 0 then
        update public.rkas_items
           set realized_amount = greatest(0, realized_amount - v_total)
         where id = old.rkas_item_id;
      end if;
    end if;

    new.finalized_at := null;
    new.finalized_by := null;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_payroll_run on public.payroll_runs;
create trigger trg_guard_payroll_run
  before update on public.payroll_runs
  for each row execute function public.guard_payroll_run();

notify pgrst, 'reload schema';

commit;
