-- ============================================================
-- 0088: Tahun ajaran untuk modul operasional harian
--
-- Menambahkan academic_year_id + trigger guard ke:
--   * subject_attendance   (date)
--   * reports              (reported_at — poin perilaku)
--   * tahfidz_records      (recorded_at)
--   * wafa_progress        (exam_date)
--   * halaqah_attendance   (year, month)
--   * ekskul_attendance    (year, month)
--
-- Setelah tahun ditutup, INSERT/UPDATE/DELETE untuk periode itu
-- ditolak DB. Tahun lain tidak terpengaruh.
-- ============================================================

alter table public.subject_attendance add column if not exists academic_year_id uuid references public.academic_years (id);
alter table public.reports add column if not exists academic_year_id uuid references public.academic_years (id);
alter table public.tahfidz_records add column if not exists academic_year_id uuid references public.academic_years (id);
alter table public.wafa_progress add column if not exists academic_year_id uuid references public.academic_years (id);
alter table public.halaqah_attendance add column if not exists academic_year_id uuid references public.academic_years (id);
alter table public.ekskul_attendance add column if not exists academic_year_id uuid references public.academic_years (id);

create index if not exists subject_attendance_year_idx
  on public.subject_attendance (academic_year_id) where academic_year_id is not null;
create index if not exists reports_year_idx
  on public.reports (academic_year_id) where academic_year_id is not null;
create index if not exists tahfidz_year_idx
  on public.tahfidz_records (academic_year_id) where academic_year_id is not null;
create index if not exists wafa_progress_year_idx
  on public.wafa_progress (academic_year_id) where academic_year_id is not null;
create index if not exists halaqah_attendance_year_idx
  on public.halaqah_attendance (academic_year_id) where academic_year_id is not null;
create index if not exists ekskul_attendance_year_idx
  on public.ekskul_attendance (academic_year_id) where academic_year_id is not null;

-- Backfill
update public.subject_attendance a
   set academic_year_id = public.resolve_academic_year(a.date)
 where a.academic_year_id is null;

update public.reports r
   set academic_year_id = public.resolve_academic_year(r.reported_at::date)
 where r.academic_year_id is null;

update public.tahfidz_records t
   set academic_year_id = public.resolve_academic_year(t.recorded_at)
 where t.academic_year_id is null;

update public.wafa_progress w
   set academic_year_id = public.resolve_academic_year(w.exam_date)
 where w.academic_year_id is null;

update public.halaqah_attendance h
   set academic_year_id = public.resolve_academic_year_month(h.year, h.month)
 where h.academic_year_id is null;

update public.ekskul_attendance e
   set academic_year_id = public.resolve_academic_year_month(e.year, e.month)
 where e.academic_year_id is null;

-- Trigger kunci tahun
drop trigger if exists trg_subject_attendance_year on public.subject_attendance;
create trigger trg_subject_attendance_year
  before insert or update or delete on public.subject_attendance
  for each row execute function public.guard_year('date');

drop trigger if exists trg_reports_year on public.reports;
create trigger trg_reports_year
  before insert or update or delete on public.reports
  for each row execute function public.guard_year('reported_at');

drop trigger if exists trg_tahfidz_year on public.tahfidz_records;
create trigger trg_tahfidz_year
  before insert or update or delete on public.tahfidz_records
  for each row execute function public.guard_year('recorded_at');

drop trigger if exists trg_wafa_progress_year on public.wafa_progress;
create trigger trg_wafa_progress_year
  before insert or update or delete on public.wafa_progress
  for each row execute function public.guard_year('exam_date');

drop trigger if exists trg_halaqah_attendance_year on public.halaqah_attendance;
create trigger trg_halaqah_attendance_year
  before insert or update or delete on public.halaqah_attendance
  for each row execute function public.guard_year_month();

drop trigger if exists trg_ekskul_attendance_year on public.ekskul_attendance;
create trigger trg_ekskul_attendance_year
  before insert or update or delete on public.ekskul_attendance
  for each row execute function public.guard_year_month();
