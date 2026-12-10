-- ============================================================
-- 0137: payroll run — periode, finalisasi, dan kunci
--
-- Aturan yang dipilih:
--   - Bendahara membuat draf periode dan mencatat komponen gaji.
--   - Pengurus (manager) boleh memfinalkan.
--   - Setelah final, item tidak bisa ditambah/diubah/dihapus.
--   - Hanya developer/admin yang boleh membuka periode final.
--
-- Modul izin baru `payroll` (CRUD) dipakai policy restrictive, supaya
-- bendahara tidak perlu izin `employees:update` hanya untuk mencatat gaji.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Tabel periode
-- ------------------------------------------------------------
create table if not exists public.payroll_runs (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  period_start     date not null default current_date,
  period_end       date,
  status           text not null default 'draft' check (status in ('draft', 'final')),
  note             text,
  finalized_at     timestamptz,
  finalized_by     uuid references public.profiles (id) on delete set null,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint payroll_runs_period_check
    check (period_end is null or period_end >= period_start)
);

create unique index if not exists payroll_runs_period_unique
  on public.payroll_runs (entity_id, period_start)
  where deleted_at is null;

create index if not exists payroll_runs_year_idx
  on public.payroll_runs (academic_year_id) where deleted_at is null;

drop trigger if exists trg_payroll_runs_updated_at on public.payroll_runs;
create trigger trg_payroll_runs_updated_at
  before update on public.payroll_runs
  for each row execute function public.set_updated_at();

drop trigger if exists trg_payroll_runs_year on public.payroll_runs;
create trigger trg_payroll_runs_year
  before insert or update or delete on public.payroll_runs
  for each row execute function public.guard_year('period_start');

drop trigger if exists trg_payroll_runs_entity on public.payroll_runs;
create trigger trg_payroll_runs_entity
  before insert on public.payroll_runs
  for each row execute function public.set_entity_default();

-- ------------------------------------------------------------
-- 2. Hubungkan komponen gaji ke periode
-- ------------------------------------------------------------
alter table public.payroll_items
  add column if not exists run_id uuid
    references public.payroll_runs (id) on delete set null;

create index if not exists payroll_items_run_idx
  on public.payroll_items (run_id) where deleted_at is null;

-- Backfill: periode untuk item lama, satu per (entity, tanggal mulai).
insert into public.payroll_runs (entity_id, academic_year_id, period_start, status)
select distinct i.entity_id, i.academic_year_id, i.period_start, 'draft'
  from public.payroll_items i
 where i.run_id is null
   and i.deleted_at is null
on conflict (entity_id, period_start) where deleted_at is null do nothing;

update public.payroll_items i
   set run_id = r.id
  from public.payroll_runs r
 where i.run_id is null
   and i.deleted_at is null
   and r.deleted_at is null
   and r.entity_id is not distinct from i.entity_id
   and r.period_start = i.period_start;

-- ------------------------------------------------------------
-- 3. Kunci periode final
-- ------------------------------------------------------------
create or replace function public.guard_payroll_run()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  if old.status = 'final' and new.status = 'draft' then
    select role::text into v_role from public.profiles where id = auth.uid();
    if v_role is null or v_role not in ('developer', 'admin') then
      raise exception 'Hanya admin atau developer yang boleh membuka periode final';
    end if;
  end if;

  if new.status = 'final' and old.status is distinct from 'final' then
    new.finalized_at := now();
    new.finalized_by := auth.uid();
  elsif new.status = 'draft' then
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

create or replace function public.guard_payroll_items()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_run_id uuid;
begin
  v_run_id := case when tg_op = 'DELETE' then old.run_id else new.run_id end;

  if v_run_id is not null then
    select status into v_status from public.payroll_runs where id = v_run_id;
    if v_status = 'final' then
      raise exception 'Periode payroll sudah final dan tidak bisa diubah';
    end if;
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists trg_guard_payroll_items on public.payroll_items;
create trigger trg_guard_payroll_items
  before insert or update or delete on public.payroll_items
  for each row execute function public.guard_payroll_items();

-- ------------------------------------------------------------
-- 4. RLS periode
-- ------------------------------------------------------------
alter table public.payroll_runs enable row level security;

drop policy if exists payroll_runs_select on public.payroll_runs;
drop policy if exists payroll_runs_insert on public.payroll_runs;
drop policy if exists payroll_runs_update on public.payroll_runs;
drop policy if exists payroll_runs_delete on public.payroll_runs;
drop policy if exists entity_scope on public.payroll_runs;
drop policy if exists rbac_insert_payroll_runs on public.payroll_runs;
drop policy if exists rbac_update_payroll_runs on public.payroll_runs;
drop policy if exists rbac_delete_payroll_runs on public.payroll_runs;

create policy payroll_runs_select on public.payroll_runs
  for select to authenticated
  using (public.is_staff() and (entity_id is null or entity_id = public.current_entity_id()));

create policy payroll_runs_insert on public.payroll_runs
  for insert to authenticated with check (public.is_staff_writer());

create policy payroll_runs_update on public.payroll_runs
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());

create policy payroll_runs_delete on public.payroll_runs
  for delete to authenticated using (public.is_staff_writer());

create policy entity_scope on public.payroll_runs as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

create policy rbac_insert_payroll_runs on public.payroll_runs as restrictive
  for insert to authenticated with check (public.has_permission('payroll:create'));
create policy rbac_update_payroll_runs on public.payroll_runs as restrictive
  for update to authenticated
  using (public.has_permission('payroll:update'))
  with check (public.has_permission('payroll:update'));
create policy rbac_delete_payroll_runs on public.payroll_runs as restrictive
  for delete to authenticated using (public.has_permission('payroll:delete'));

-- ------------------------------------------------------------
-- 5. Komponen gaji pindah modul izin: employees → payroll
-- ------------------------------------------------------------
drop policy if exists rbac_insert_payroll_items on public.payroll_items;
drop policy if exists rbac_update_payroll_items on public.payroll_items;
drop policy if exists rbac_delete_payroll_items on public.payroll_items;

create policy rbac_insert_payroll_items on public.payroll_items as restrictive
  for insert to authenticated with check (public.has_permission('payroll:create'));
create policy rbac_update_payroll_items on public.payroll_items as restrictive
  for update to authenticated
  using (public.has_permission('payroll:update'))
  with check (public.has_permission('payroll:update'));
create policy rbac_delete_payroll_items on public.payroll_items as restrictive
  for delete to authenticated using (public.has_permission('payroll:delete'));

-- ------------------------------------------------------------
-- 6. Izin baru untuk role yang sudah berjalan
-- ------------------------------------------------------------
insert into public.role_permissions (role_key, permission)
select 'manager', p from unnest(array[
  'payroll:read', 'payroll:create', 'payroll:update', 'payroll:delete'
]) p
on conflict (role_key, permission) do nothing;

insert into public.role_permissions (role_key, permission)
select 'treasurer', p from unnest(array[
  'payroll:read', 'payroll:create', 'payroll:update', 'payroll:delete',
  'employees:read'
]) p
on conflict (role_key, permission) do nothing;

notify pgrst, 'reload schema';

commit;
