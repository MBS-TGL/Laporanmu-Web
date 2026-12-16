-- ============================================================
-- 0164: Rekap data terkait satu tahun ajaran
--
-- academic_year_usage(p_year_id) -> daftar (table_name, row_count)
-- untuk setiap tabel yang punya kolom academic_year_id. security invoker:
-- RLS, isolasi entity, dan izin baca pemanggil tetap berlaku. Kolom
-- deleted_at diperiksa dinamis sehingga tabel soft delete tidak
-- menghitung baris terhapus.
--
-- Daftar tabel di sini harus sama dengan YEAR_USAGE_TABLES di
-- src/features/academic-years/yearUsage.ts (dijaga test).
-- ============================================================

create or replace function public.academic_year_usage(p_year_id uuid)
returns table (table_name text, row_count bigint)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_tables text[] := array[
    'student_enrollments', 'scholarships', 'student_achievements',
    'classes', 'class_subjects', 'time_slots', 'academic_calendar_events',
    'student_attendance', 'subject_attendance', 'attendance_events',
    'assessments', 'assessment_scores', 'grade_configs',
    'student_monthly_reports', 'student_semester_reports',
    'halaqah_assessments', 'halaqah_assessment_items', 'halaqah_attendance',
    'tahfidz_records', 'tahfidz_targets', 'wafa_progress',
    'mutabaah_logs',
    'curriculum_docs', 'supervisions', 'lms_materials', 'lms_submissions',
    'exam_schedules',
    'graduation_checks', 'cocurricular_scores', 'cocurricular_activities',
    'cocurricular_meeting_scores',
    'ekskul_attendance',
    'spp_components', 'spp_obligations', 'spp_payments',
    'savings_transactions', 'coop_sales', 'zis_donations',
    'rkas_items', 'payroll_runs', 'payroll_items',
    'leave_permits', 'mass_returns',
    'gate_logs', 'reports', 'counseling_logs', 'health_logs',
    'book_loans', 'book_reservations',
    'asset_loans', 'asset_maintenance', 'asset_tickets', 'procurement_requests',
    'staff_documents', 'staff_leaves',
    'position_assignments', 'official_letters', 'helpdesk_tickets'
  ];
  v_table text;
  v_count bigint;
  v_has_deleted boolean;
begin
  foreach v_table in array v_tables loop
    if to_regclass(format('public.%I', v_table)) is null then
      continue;
    end if;

    select exists (
      select 1
        from information_schema.columns c
       where c.table_schema = 'public'
         and c.table_name = v_table
         and c.column_name = 'deleted_at'
    ) into v_has_deleted;

    begin
      if v_has_deleted then
        execute format(
          'select count(*) from public.%I where academic_year_id = $1 and deleted_at is null',
          v_table
        ) into v_count using p_year_id;
      else
        execute format(
          'select count(*) from public.%I where academic_year_id = $1',
          v_table
        ) into v_count using p_year_id;
      end if;
    exception
      when insufficient_privilege or undefined_table or undefined_column then
        v_count := 0;
    end;

    if v_count > 0 then
      table_name := v_table;
      row_count := v_count;
      return next;
    end if;
  end loop;
end;
$$;

revoke execute on function public.academic_year_usage(uuid) from public, anon;
grant execute on function public.academic_year_usage(uuid) to authenticated;
