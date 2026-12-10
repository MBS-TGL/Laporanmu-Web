-- ============================================================
-- 0144: jadwal ujian terpusat
--
-- Satu baris = satu sesi ujian (kelas + mapel + tanggal + jam + ruang +
-- pengawas). Berlaku untuk ujian tulis maupun CBT; tidak menggantikan
-- `cbt_exams`, hanya menjadwalkannya.
--
-- Modul izin: `schedules` (Jadwal).
-- ============================================================

begin;

create table if not exists public.exam_schedules (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  title            text not null,
  exam_type        text not null default 'pts'
                   check (exam_type in ('pts', 'pas', 'sumatif', 'lainnya')),
  class_id         uuid references public.classes (id) on delete cascade,
  subject_id       uuid references public.subjects (id) on delete set null,
  exam_date        date not null default current_date,
  start_time       time not null,
  end_time         time not null,
  room             text,
  supervisor_id    uuid references public.employees (id) on delete set null,
  note             text,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint exam_schedules_time_check check (end_time > start_time)
);

create index if not exists exam_schedules_date_idx
  on public.exam_schedules (exam_date, start_time) where deleted_at is null;
create index if not exists exam_schedules_class_idx
  on public.exam_schedules (class_id) where deleted_at is null;
create index if not exists exam_schedules_year_idx
  on public.exam_schedules (academic_year_id) where deleted_at is null;

drop trigger if exists trg_exam_schedules_updated_at on public.exam_schedules;
create trigger trg_exam_schedules_updated_at
  before update on public.exam_schedules
  for each row execute function public.set_updated_at();

drop trigger if exists trg_exam_schedules_year on public.exam_schedules;
create trigger trg_exam_schedules_year
  before insert or update or delete on public.exam_schedules
  for each row execute function public.guard_year('exam_date');

drop trigger if exists trg_exam_schedules_entity on public.exam_schedules;
create trigger trg_exam_schedules_entity
  before insert on public.exam_schedules
  for each row execute function public.set_entity_default();

alter table public.exam_schedules enable row level security;

drop policy if exists exam_schedules_select on public.exam_schedules;
drop policy if exists exam_schedules_insert on public.exam_schedules;
drop policy if exists exam_schedules_update on public.exam_schedules;
drop policy if exists exam_schedules_delete on public.exam_schedules;
drop policy if exists entity_scope on public.exam_schedules;
drop policy if exists rbac_insert_exam_schedules on public.exam_schedules;
drop policy if exists rbac_update_exam_schedules on public.exam_schedules;
drop policy if exists rbac_delete_exam_schedules on public.exam_schedules;

create policy exam_schedules_select on public.exam_schedules
  for select to authenticated
  using (public.is_staff() and (entity_id is null or entity_id = public.current_entity_id()));

create policy exam_schedules_insert on public.exam_schedules
  for insert to authenticated with check (public.is_staff_writer());

create policy exam_schedules_update on public.exam_schedules
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());

create policy exam_schedules_delete on public.exam_schedules
  for delete to authenticated using (public.is_staff_writer());

create policy entity_scope on public.exam_schedules as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

create policy rbac_insert_exam_schedules on public.exam_schedules as restrictive
  for insert to authenticated with check (public.has_permission('schedules:create'));
create policy rbac_update_exam_schedules on public.exam_schedules as restrictive
  for update to authenticated
  using (public.has_permission('schedules:update'))
  with check (public.has_permission('schedules:update'));
create policy rbac_delete_exam_schedules on public.exam_schedules as restrictive
  for delete to authenticated using (public.has_permission('schedules:delete'));

notify pgrst, 'reload schema';

commit;
