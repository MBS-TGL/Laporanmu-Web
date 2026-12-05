-- ============================================================
-- 0087: Tahun ajaran untuk rapor, absensi harian, dan nilai
--
-- * student_monthly_reports: + academic_year_id, class_id (snapshot
--   kelas saat rapor dibuat), finalized_at/by.
-- * student_semester_reports: + class_id (snapshot), snapshot jsonb
--   (kop/template/label saat finalisasi), finalized_at/by.
-- * student_attendance: + academic_year_id.
-- * assessments / assessment_scores: + academic_year_id.
-- * Trigger guard_year di tabel-tabel ini + grade_configs,
--   class_subjects, student_semester_reports.
--
-- Backfill memakai tanggal/periode yang sudah ada; class_id diambil
-- dari student_enrollments (0086) agar historis, fallback kelas
-- sekarang.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Kolom baru
-- ------------------------------------------------------------
alter table public.student_monthly_reports
  add column if not exists academic_year_id uuid references public.academic_years (id),
  add column if not exists class_id uuid references public.classes (id) on delete set null,
  add column if not exists finalized_at timestamptz,
  add column if not exists finalized_by uuid references public.profiles (id) on delete set null;

alter table public.student_semester_reports
  add column if not exists class_id uuid references public.classes (id) on delete set null,
  add column if not exists snapshot jsonb,
  add column if not exists finalized_at timestamptz,
  add column if not exists finalized_by uuid references public.profiles (id) on delete set null;

alter table public.student_attendance
  add column if not exists academic_year_id uuid references public.academic_years (id);

alter table public.assessments
  add column if not exists academic_year_id uuid references public.academic_years (id);
alter table public.assessment_scores
  add column if not exists academic_year_id uuid references public.academic_years (id);

create index if not exists monthly_reports_year_idx
  on public.student_monthly_reports (academic_year_id) where academic_year_id is not null;
create index if not exists monthly_reports_class_idx
  on public.student_monthly_reports (class_id) where class_id is not null;
create index if not exists semester_reports_class_idx
  on public.student_semester_reports (class_id) where class_id is not null;
create index if not exists student_attendance_year_idx
  on public.student_attendance (academic_year_id) where academic_year_id is not null;
create index if not exists assessments_year_idx
  on public.assessments (academic_year_id) where academic_year_id is not null;
create index if not exists assessment_scores_year_idx
  on public.assessment_scores (academic_year_id) where academic_year_id is not null;

-- ------------------------------------------------------------
-- 2. Backfill
-- ------------------------------------------------------------
update public.student_monthly_reports r
   set academic_year_id = public.resolve_academic_year(make_date(r.year, r.month, 15))
 where r.academic_year_id is null;

update public.student_monthly_reports r
   set class_id = coalesce(
         (select e.class_id from public.student_enrollments e
           where e.student_id = r.student_id
             and e.academic_year_id = r.academic_year_id
             and e.deleted_at is null
           limit 1),
         (select s.class_id from public.students s where s.id = r.student_id)
       )
 where r.class_id is null;

update public.student_semester_reports r
   set class_id = coalesce(
         (select e.class_id from public.student_enrollments e
           where e.student_id = r.student_id
             and e.academic_year_id = r.academic_year_id
             and e.deleted_at is null
           limit 1),
         (select s.class_id from public.students s where s.id = r.student_id)
       )
 where r.class_id is null;

update public.student_attendance a
   set academic_year_id = public.resolve_academic_year(make_date(a.year, a.month, 15))
 where a.academic_year_id is null;

update public.assessments a
   set academic_year_id = cs.academic_year_id
  from public.class_subjects cs
 where cs.id = a.class_subject_id
   and a.academic_year_id is null;

update public.assessment_scores sc
   set academic_year_id = a.academic_year_id
  from public.assessments a
 where a.id = sc.assessment_id
   and sc.academic_year_id is null;

-- ------------------------------------------------------------
-- 3. Trigger kunci tahun
-- ------------------------------------------------------------

-- assessments: turunkan tahun dari class_subjects bila klien tidak mengirim.
create or replace function public.sync_assessment_year()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_year uuid;
begin
  if tg_op = 'DELETE' then
    perform public.assert_year_writable(old.academic_year_id);
    return old;
  end if;
  if tg_op = 'UPDATE' then
    perform public.assert_year_writable(old.academic_year_id);
  end if;
  v_year := new.academic_year_id;
  if v_year is null then
    select academic_year_id into v_year
      from public.class_subjects where id = new.class_subject_id;
  end if;
  new.academic_year_id := v_year;
  perform public.assert_year_writable(v_year);
  return new;
end;
$$;

-- assessment_scores: turunkan tahun dari assessments.
create or replace function public.sync_assessment_score_year()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_year uuid;
begin
  if tg_op = 'DELETE' then
    perform public.assert_year_writable(old.academic_year_id);
    return old;
  end if;
  if tg_op = 'UPDATE' then
    perform public.assert_year_writable(old.academic_year_id);
  end if;
  v_year := new.academic_year_id;
  if v_year is null then
    select academic_year_id into v_year
      from public.assessments where id = new.assessment_id;
  end if;
  new.academic_year_id := v_year;
  perform public.assert_year_writable(v_year);
  return new;
end;
$$;

drop trigger if exists trg_monthly_reports_year on public.student_monthly_reports;
create trigger trg_monthly_reports_year
  before insert or update or delete on public.student_monthly_reports
  for each row execute function public.guard_year_month();

drop trigger if exists trg_semester_reports_year on public.student_semester_reports;
create trigger trg_semester_reports_year
  before insert or update or delete on public.student_semester_reports
  for each row execute function public.guard_year();

drop trigger if exists trg_attendance_year on public.student_attendance;
create trigger trg_attendance_year
  before insert or update or delete on public.student_attendance
  for each row execute function public.guard_year_month();

drop trigger if exists trg_assessments_year on public.assessments;
create trigger trg_assessments_year
  before insert or update or delete on public.assessments
  for each row execute function public.sync_assessment_year();

drop trigger if exists trg_assessment_scores_year on public.assessment_scores;
create trigger trg_assessment_scores_year
  before insert or update or delete on public.assessment_scores
  for each row execute function public.sync_assessment_score_year();

drop trigger if exists trg_grade_configs_year on public.grade_configs;
create trigger trg_grade_configs_year
  before insert or update or delete on public.grade_configs
  for each row execute function public.guard_year();

drop trigger if exists trg_class_subjects_year on public.class_subjects;
create trigger trg_class_subjects_year
  before insert or update or delete on public.class_subjects
  for each row execute function public.guard_year();

drop trigger if exists trg_spp_components_year on public.spp_components;
create trigger trg_spp_components_year
  before insert or update or delete on public.spp_components
  for each row execute function public.guard_year();
