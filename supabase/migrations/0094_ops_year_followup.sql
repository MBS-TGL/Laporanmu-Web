-- ============================================================
-- 0094: Tahun ajaran untuk modul yang belum terkunci
--
-- Menambahkan academic_year_id + trigger kunci untuk:
--   academic_calendar_events (sudah punya kolom, belum ada trigger)
--   admissions, cbt_exams, cbt_attempts, suspensions,
--   official_letters, teacher_attendance
--
-- Backfill dilakukan SEBELUM trigger dipasang, jadi baris lama pada
-- tahun terkunci tidak menghalangi migrasi.
--
-- Semua DDL dijaga to_regclass(...) agar tabel modul yang belum
-- dimigrasikan dilewati, bukan menggagalkan file.
-- Prasyarat: 0092 dan 0093.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Tambah kolom academic_year_id (bila tabel ada)
-- ------------------------------------------------------------
do $$
declare
  t text;
  tables text[] := array[
    'admissions', 'cbt_exams', 'cbt_attempts',
    'suspensions', 'official_letters', 'teacher_attendance'
  ];
begin
  foreach t in array tables loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format(
        'alter table public.%I add column if not exists academic_year_id uuid references public.academic_years (id)',
        t
      );
      execute format(
        'create index if not exists %I on public.%I (academic_year_id)',
        t || '_year_idx', t
      );
    end if;
  end loop;
end $$;

-- ------------------------------------------------------------
-- 2. Backfill tahun dari tanggal atau parent
-- ------------------------------------------------------------
do $$
begin
  if to_regclass('public.academic_calendar_events') is not null then
    update public.academic_calendar_events
       set academic_year_id = public.resolve_academic_year(start_date)
     where academic_year_id is null;
    create index if not exists academic_calendar_year_idx
      on public.academic_calendar_events (academic_year_id);
  end if;

  if to_regclass('public.admissions') is not null then
    update public.admissions
       set academic_year_id = public.resolve_academic_year(created_at::date)
     where academic_year_id is null;
  end if;

  if to_regclass('public.cbt_exams') is not null then
    update public.cbt_exams e
       set academic_year_id = cs.academic_year_id
      from public.class_subjects cs
     where cs.id = e.class_subject_id and e.academic_year_id is null;
    update public.cbt_exams
       set academic_year_id = public.resolve_academic_year(created_at::date)
     where academic_year_id is null;
  end if;

  if to_regclass('public.cbt_attempts') is not null then
    update public.cbt_attempts a
       set academic_year_id = e.academic_year_id
      from public.cbt_exams e
     where e.id = a.exam_id and a.academic_year_id is null;
  end if;

  if to_regclass('public.suspensions') is not null then
    update public.suspensions
       set academic_year_id = public.resolve_academic_year(start_date)
     where academic_year_id is null;
  end if;

  if to_regclass('public.official_letters') is not null then
    update public.official_letters
       set academic_year_id = public.resolve_academic_year(issued_date)
     where academic_year_id is null;
  end if;

  if to_regclass('public.teacher_attendance') is not null then
    update public.teacher_attendance
       set academic_year_id = public.resolve_academic_year(date)
     where academic_year_id is null;
  end if;
end $$;

-- ------------------------------------------------------------
-- 3. Trigger untuk CBT (tahun diturunkan dari parent)
-- ------------------------------------------------------------
create or replace function public.sync_cbt_exam_year()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year uuid;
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

create or replace function public.sync_cbt_attempt_year()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year uuid;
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
      from public.cbt_exams where id = new.exam_id;
  end if;
  new.academic_year_id := v_year;
  perform public.assert_year_writable(v_year);
  return new;
end;
$$;

-- ------------------------------------------------------------
-- 4. Pasang trigger guard (kondisional)
-- ------------------------------------------------------------
do $$
begin
  if to_regclass('public.academic_calendar_events') is not null then
    execute 'drop trigger if exists trg_academic_calendar_year on public.academic_calendar_events';
    execute 'create trigger trg_academic_calendar_year before insert or update or delete on public.academic_calendar_events for each row execute function public.guard_year(''start_date'')';
  end if;

  if to_regclass('public.admissions') is not null then
    execute 'drop trigger if exists trg_admissions_year on public.admissions';
    execute 'create trigger trg_admissions_year before insert or update or delete on public.admissions for each row execute function public.guard_year(''created_at'')';
  end if;

  if to_regclass('public.cbt_exams') is not null then
    execute 'drop trigger if exists trg_cbt_exams_year on public.cbt_exams';
    execute 'create trigger trg_cbt_exams_year before insert or update or delete on public.cbt_exams for each row execute function public.sync_cbt_exam_year()';
  end if;

  if to_regclass('public.cbt_attempts') is not null then
    execute 'drop trigger if exists trg_cbt_attempts_year on public.cbt_attempts';
    execute 'create trigger trg_cbt_attempts_year before insert or update or delete on public.cbt_attempts for each row execute function public.sync_cbt_attempt_year()';
  end if;

  if to_regclass('public.suspensions') is not null then
    execute 'drop trigger if exists trg_suspensions_year on public.suspensions';
    execute 'create trigger trg_suspensions_year before insert or update or delete on public.suspensions for each row execute function public.guard_year(''start_date'')';
  end if;

  if to_regclass('public.official_letters') is not null then
    execute 'drop trigger if exists trg_official_letters_year on public.official_letters';
    execute 'create trigger trg_official_letters_year before insert or update or delete on public.official_letters for each row execute function public.guard_year(''issued_date'')';
  end if;

  if to_regclass('public.teacher_attendance') is not null then
    execute 'drop trigger if exists trg_teacher_attendance_year on public.teacher_attendance';
    execute 'create trigger trg_teacher_attendance_year before insert or update or delete on public.teacher_attendance for each row execute function public.guard_year(''date'')';
  end if;
end $$;

-- ------------------------------------------------------------
-- 5. Perluas pemantauan integritas
-- ------------------------------------------------------------
create or replace function public.archive_integrity()
returns table (tabel text, tahun_kosong bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  t text;
  v_count bigint;
  tables text[] := array[
    'student_monthly_reports', 'student_semester_reports', 'student_attendance',
    'reports', 'tahfidz_records', 'wafa_progress', 'savings_transactions',
    'book_loans', 'spp_payments', 'gate_logs', 'academic_calendar_events',
    'admissions', 'cbt_exams', 'cbt_attempts', 'suspensions',
    'official_letters', 'teacher_attendance'
  ];
begin
  foreach t in array tables loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format(
        'select count(*) filter (where academic_year_id is null) from public.%I',
        t
      ) into v_count;
      tabel := t;
      tahun_kosong := v_count;
      return next;
    end if;
  end loop;
end;
$$;
