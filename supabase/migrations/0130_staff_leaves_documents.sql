-- ============================================================
-- 0130: Kepegawaian — cuti/izin dan dokumen/ kontrak pegawai
-- ============================================================
-- Dua tabel baru yang merujuk `employees.id` (PRD §7.5: jangan menduplikasi
-- data pegawai). Keduanya terikat tahun ajaran, punya entity_id, dan RLS
-- restrictive entity_scope — kontrak arsip proyek (docs/ARCHIVE.md).
--
-- Izin tulis memakai modul RBAC `employees` yang sudah ada, supaya matriks
-- Peran tidak perlu menambah modul baru.
--
-- Idempoten: `create table if not exists`, `drop policy if exists` sebelum
-- `create policy`, dan `drop trigger if exists` sebelum `create trigger`.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Cuti & Izin
-- ------------------------------------------------------------
create table if not exists public.staff_leaves (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  employee_id      uuid not null references public.employees (id) on delete cascade,
  kind             text not null default 'cuti'
                   check (kind in ('cuti', 'izin', 'sakit', 'dinas_luar')),
  start_date       date not null,
  end_date         date not null,
  reason           text,
  status           text not null default 'pending'
                   check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  decided_by       uuid references public.profiles (id) on delete set null,
  decided_at       timestamptz,
  decision_note    text,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint staff_leaves_range_check check (end_date >= start_date)
);

create index if not exists staff_leaves_employee_idx
  on public.staff_leaves (employee_id) where deleted_at is null;
create index if not exists staff_leaves_year_idx
  on public.staff_leaves (academic_year_id) where deleted_at is null;
create index if not exists staff_leaves_status_idx
  on public.staff_leaves (status) where deleted_at is null;

drop trigger if exists trg_staff_leaves_updated_at on public.staff_leaves;
create trigger trg_staff_leaves_updated_at
  before update on public.staff_leaves
  for each row execute function public.set_updated_at();

-- Tahun terkunci tidak boleh menerima cuti baru.
drop trigger if exists trg_staff_leaves_year on public.staff_leaves;
create trigger trg_staff_leaves_year
  before insert or update or delete on public.staff_leaves
  for each row execute function public.guard_year('start_date');

-- entity_id wajib terisi SEBELUM policy restrictive entity_scope dievaluasi.
drop trigger if exists trg_staff_leaves_entity on public.staff_leaves;
create trigger trg_staff_leaves_entity
  before insert on public.staff_leaves
  for each row execute function public.set_entity_default();

-- ------------------------------------------------------------
-- 2. Dokumen & Kontrak
-- ------------------------------------------------------------
create table if not exists public.staff_documents (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  employee_id      uuid not null references public.employees (id) on delete cascade,
  kind             text not null default 'sk'
                   check (kind in ('sk', 'kontrak', 'sertifikat', 'lainnya')),
  title            text not null,
  number           text,
  issued_date      date,
  expiry_date      date,
  file_url         text,
  note             text,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint staff_documents_expiry_check check (expiry_date is null or issued_date is null or expiry_date >= issued_date)
);

create index if not exists staff_documents_employee_idx
  on public.staff_documents (employee_id) where deleted_at is null;
create index if not exists staff_documents_year_idx
  on public.staff_documents (academic_year_id) where deleted_at is null;
create index if not exists staff_documents_expiry_idx
  on public.staff_documents (expiry_date) where deleted_at is null;

drop trigger if exists trg_staff_documents_updated_at on public.staff_documents;
create trigger trg_staff_documents_updated_at
  before update on public.staff_documents
  for each row execute function public.set_updated_at();

drop trigger if exists trg_staff_documents_year on public.staff_documents;
create trigger trg_staff_documents_year
  before insert or update or delete on public.staff_documents
  for each row execute function public.guard_year('issued_date');

drop trigger if exists trg_staff_documents_entity on public.staff_documents;
create trigger trg_staff_documents_entity
  before insert on public.staff_documents
  for each row execute function public.set_entity_default();

-- ------------------------------------------------------------
-- 3. RLS dasar (pola 0052): baca staf, tulis staf penulis
-- ------------------------------------------------------------
alter table public.staff_leaves enable row level security;
alter table public.staff_documents enable row level security;

drop policy if exists "staff_leaves_select" on public.staff_leaves;
drop policy if exists "staff_leaves_insert" on public.staff_leaves;
drop policy if exists "staff_leaves_update" on public.staff_leaves;
drop policy if exists "staff_leaves_delete" on public.staff_leaves;

create policy "staff_leaves_select" on public.staff_leaves
  for select to authenticated
  using (public.is_staff() and (entity_id is null or entity_id = public.current_entity_id()));
create policy "staff_leaves_insert" on public.staff_leaves
  for insert to authenticated with check (public.is_staff_writer());
create policy "staff_leaves_update" on public.staff_leaves
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());
create policy "staff_leaves_delete" on public.staff_leaves
  for delete to authenticated using (public.is_staff_writer());

drop policy if exists "staff_documents_select" on public.staff_documents;
drop policy if exists "staff_documents_insert" on public.staff_documents;
drop policy if exists "staff_documents_update" on public.staff_documents;
drop policy if exists "staff_documents_delete" on public.staff_documents;

create policy "staff_documents_select" on public.staff_documents
  for select to authenticated
  using (public.is_staff() and (entity_id is null or entity_id = public.current_entity_id()));
create policy "staff_documents_insert" on public.staff_documents
  for insert to authenticated with check (public.is_staff_writer());
create policy "staff_documents_update" on public.staff_documents
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());
create policy "staff_documents_delete" on public.staff_documents
  for delete to authenticated using (public.is_staff_writer());

-- ------------------------------------------------------------
-- 4. Isolasi entity (restrictive) — kontrak docs/ARCHIVE.md
-- ------------------------------------------------------------
drop policy if exists entity_scope on public.staff_leaves;
create policy entity_scope on public.staff_leaves
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

drop policy if exists entity_scope on public.staff_documents;
create policy entity_scope on public.staff_documents
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- ------------------------------------------------------------
-- 5. RBAC restrictive (pola 0120) — modul `employees`
-- ------------------------------------------------------------
do $$
declare
  v_table text;
begin
  foreach v_table in array array['staff_leaves', 'staff_documents']
  loop
    execute format('drop policy if exists %I on public.%I', 'rbac_insert_' || v_table, v_table);
    execute format('drop policy if exists %I on public.%I', 'rbac_update_' || v_table, v_table);
    execute format('drop policy if exists %I on public.%I', 'rbac_delete_' || v_table, v_table);

    execute format(
      'create policy %I on public.%I as restrictive for insert to authenticated with check (public.has_permission(%L))',
      'rbac_insert_' || v_table, v_table, 'employees:create'
    );
    execute format(
      'create policy %I on public.%I as restrictive for update to authenticated using (public.has_permission(%L)) with check (public.has_permission(%L))',
      'rbac_update_' || v_table, v_table, 'employees:update', 'employees:update'
    );
    execute format(
      'create policy %I on public.%I as restrictive for delete to authenticated using (public.has_permission(%L))',
      'rbac_delete_' || v_table, v_table, 'employees:delete'
    );
  end loop;
end $$;

notify pgrst, 'reload schema';

commit;
