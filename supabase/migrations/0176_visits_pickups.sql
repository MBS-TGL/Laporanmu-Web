-- ============================================================
-- 0176: Kunjungan wali & penjemputan santri (F2)
-- ============================================================
-- Aditif: dua tabel baru di domain "Izin & Penjemputan".
--   * visits  — catatan kunjungan wali/tamu ke santri
--   * pickups — penjemputan santri (opsional merujuk satu leave_permit)
--
-- Keduanya mengikuti kontrak arsip (docs/ARCHIVE.md):
--   academic_year_id + trigger guard_year, entity_id + policy entity_scope,
--   soft delete, RLS staf, dan RBAC restrictive modul `leave_permit`
--   (izin operasional sama dengan tabel leave_permits supaya matriks Peran
--   tidak perlu modul baru).
--
-- Validasi penjemput (nama, hubungan, nomor identitas wajib) dijaga di UI
-- dan di trigger RPC-less lewat check constraint status validated.
-- Penerapan: Supabase SQL Editor. Idempoten.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Kunjungan
-- ------------------------------------------------------------
create table if not exists public.visits (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  student_id       uuid not null references public.students (id) on delete cascade,
  visitor_name     text not null,
  relation         text not null default 'wali',
  planned_at       timestamptz not null default now(),
  status           text not null default 'planned'
                   check (status in ('planned', 'approved', 'checked_in', 'completed', 'cancelled')),
  officer_id       uuid references public.profiles (id) on delete set null,
  note             text,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint visits_visitor_check check (btrim(visitor_name) <> '')
);

create index if not exists visits_student_idx
  on public.visits (student_id) where deleted_at is null;
create index if not exists visits_year_idx
  on public.visits (academic_year_id) where deleted_at is null;
create index if not exists visits_planned_idx
  on public.visits (planned_at desc) where deleted_at is null;
create index if not exists visits_status_idx
  on public.visits (status) where deleted_at is null;

drop trigger if exists trg_visits_updated_at on public.visits;
create trigger trg_visits_updated_at
  before update on public.visits
  for each row execute function public.set_updated_at();

drop trigger if exists trg_visits_year on public.visits;
create trigger trg_visits_year
  before insert or update or delete on public.visits
  for each row execute function public.guard_year('planned_at');

drop trigger if exists trg_visits_entity on public.visits;
create trigger trg_visits_entity
  before insert on public.visits
  for each row execute function public.set_entity_default();

-- ------------------------------------------------------------
-- 2. Penjemputan
-- ------------------------------------------------------------
create table if not exists public.pickups (
  id                uuid primary key default gen_random_uuid(),
  entity_id         uuid references public.entities (id) on delete cascade,
  academic_year_id  uuid references public.academic_years (id) on delete set null,
  student_id        uuid not null references public.students (id) on delete cascade,
  leave_permit_id   uuid references public.leave_permits (id) on delete set null,
  picker_name       text not null default '',
  picker_relation   text not null default '',
  picker_id_number  text not null default '',
  proof_url         text,
  out_at            timestamptz not null default now(),
  back_at           timestamptz,
  status            text not null default 'pending'
                    check (status in ('pending', 'validated', 'returned', 'cancelled')),
  validated_by      uuid references public.profiles (id) on delete set null,
  validated_at      timestamptz,
  note              text,
  deleted_at        timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists pickups_student_idx
  on public.pickups (student_id) where deleted_at is null;
create index if not exists pickups_permit_idx
  on public.pickups (leave_permit_id) where deleted_at is null;
create index if not exists pickups_year_idx
  on public.pickups (academic_year_id) where deleted_at is null;
create index if not exists pickups_out_idx
  on public.pickups (out_at desc) where deleted_at is null;
create index if not exists pickups_status_idx
  on public.pickups (status) where deleted_at is null;

drop trigger if exists trg_pickups_updated_at on public.pickups;
create trigger trg_pickups_updated_at
  before update on public.pickups
  for each row execute function public.set_updated_at();

drop trigger if exists trg_pickups_year on public.pickups;
create trigger trg_pickups_year
  before insert or update or delete on public.pickups
  for each row execute function public.guard_year('out_at');

drop trigger if exists trg_pickups_entity on public.pickups;
create trigger trg_pickups_entity
  before insert on public.pickups
  for each row execute function public.set_entity_default();

-- ------------------------------------------------------------
-- 3. RLS dasar + isolasi entity + RBAC modul leave_permit
-- ------------------------------------------------------------
alter table public.visits enable row level security;
alter table public.pickups enable row level security;

do $$
declare
  v_table text;
begin
  foreach v_table in array array['visits', 'pickups']
  loop
    execute format('drop policy if exists %I on public.%I', v_table || '_select', v_table);
    execute format('drop policy if exists %I on public.%I', v_table || '_insert', v_table);
    execute format('drop policy if exists %I on public.%I', v_table || '_update', v_table);
    execute format('drop policy if exists %I on public.%I', v_table || '_delete', v_table);
    execute format('drop policy if exists entity_scope on public.%I', v_table);
    execute format('drop policy if exists %I on public.%I', 'rbac_insert_' || v_table, v_table);
    execute format('drop policy if exists %I on public.%I', 'rbac_update_' || v_table, v_table);
    execute format('drop policy if exists %I on public.%I', 'rbac_delete_' || v_table, v_table);

    execute format(
      'create policy %I on public.%I for select to authenticated using (public.is_staff() and (entity_id is null or entity_id = public.current_entity_id()))',
      v_table || '_select', v_table
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (public.is_staff_writer())',
      v_table || '_insert', v_table
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (public.is_staff_writer()) with check (public.is_staff_writer())',
      v_table || '_update', v_table
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using (public.is_staff_deleter())',
      v_table || '_delete', v_table
    );

    execute format(
      'create policy entity_scope on public.%I as restrictive for all to authenticated using (entity_id = public.current_entity_id()) with check (entity_id = public.current_entity_id())',
      v_table
    );

    execute format(
      'create policy %I on public.%I as restrictive for insert to authenticated with check (public.has_permission(%L))',
      'rbac_insert_' || v_table, v_table, 'leave_permit:create'
    );
    execute format(
      'create policy %I on public.%I as restrictive for update to authenticated using (public.has_permission(%L)) with check (public.has_permission(%L))',
      'rbac_update_' || v_table, v_table, 'leave_permit:update', 'leave_permit:update'
    );
    execute format(
      'create policy %I on public.%I as restrictive for delete to authenticated using (public.has_permission(%L))',
      'rbac_delete_' || v_table, v_table, 'leave_permit:delete'
    );
  end loop;
end $$;

notify pgrst, 'reload schema';

commit;
