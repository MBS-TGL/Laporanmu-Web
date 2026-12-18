-- ============================================================
-- 0172: Absensi kegiatan harian santri
--        (sholat fardhu 5x, piket pagi/sore, sholat malam/tahajjud)
--
-- Satu baris = satu santri pada satu tanggal. `marks` jsonb menyimpan
-- status per kegiatan: {"subuh":"H","morning_duty":"A",...}.
-- Nilai status: H (terlaksana), U (uzur), A (alpa). Kegiatan yang belum
-- diisi tidak memiliki key.
--
-- Kontrak arsip (docs/ARCHIVE.md):
--   * berperiode: academic_year_id + guard_year('date') + index tahun
--   * operasional: entity_id + set_entity_default + policy entity_scope
--   * soft delete: deleted_at
-- Idempoten. Penomoran 0172 (0171 terakhir).
-- ============================================================

begin;

create table if not exists public.student_daily_activities (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  student_id       uuid not null references public.students (id) on delete cascade,
  class_id         uuid not null references public.classes (id) on delete cascade,
  date             date not null,
  marks            jsonb not null default '{}'::jsonb check (jsonb_typeof(marks) = 'object'),
  updated_by       uuid references public.profiles (id) on delete set null,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- Satu baris per santri per tanggal (target upsert onConflict).
create unique index if not exists student_daily_activities_student_date_unique
  on public.student_daily_activities (student_id, date);

create index if not exists student_daily_activities_class_date_idx
  on public.student_daily_activities (class_id, date)
  where deleted_at is null;

create index if not exists student_daily_activities_year_idx
  on public.student_daily_activities (entity_id, academic_year_id, date desc)
  where deleted_at is null;

drop trigger if exists trg_student_daily_activities_updated_at on public.student_daily_activities;
create trigger trg_student_daily_activities_updated_at
  before update on public.student_daily_activities
  for each row execute function public.set_updated_at();

drop trigger if exists trg_student_daily_activities_entity on public.student_daily_activities;
create trigger trg_student_daily_activities_entity
  before insert on public.student_daily_activities
  for each row execute function public.set_entity_default();

drop trigger if exists trg_student_daily_activities_year on public.student_daily_activities;
create trigger trg_student_daily_activities_year
  before insert or update or delete on public.student_daily_activities
  for each row execute function public.guard_year('date');

alter table public.student_daily_activities enable row level security;

drop policy if exists student_daily_activities_select on public.student_daily_activities;
create policy student_daily_activities_select on public.student_daily_activities
  for select to authenticated using (public.is_staff());

drop policy if exists student_daily_activities_insert on public.student_daily_activities;
create policy student_daily_activities_insert on public.student_daily_activities
  for insert to authenticated with check (public.is_staff_writer());

drop policy if exists student_daily_activities_update on public.student_daily_activities;
create policy student_daily_activities_update on public.student_daily_activities
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());

drop policy if exists student_daily_activities_delete on public.student_daily_activities;
create policy student_daily_activities_delete on public.student_daily_activities
  for delete to authenticated using (public.is_staff_deleter());

drop policy if exists entity_scope on public.student_daily_activities;
create policy entity_scope on public.student_daily_activities
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

insert into public.feature_flags (key, label, category, description, enabled, sort_order) values
  ('attendance.daily_activities', 'Kegiatan Harian Santri', 'attendance',
   'Absensi sholat fardhu, piket pagi/sore, dan sholat malam santri', true, 42)
on conflict (key) do nothing;

notify pgrst, 'reload schema';

commit;
