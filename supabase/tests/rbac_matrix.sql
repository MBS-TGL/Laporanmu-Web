-- ============================================================
-- Verifikasi matriks RBAC (migrasi 0120). Jalankan di SQL Editor.
--
-- Output: satu baris per cek. Semua harus `PASS`; satu `FAIL` berarti
-- rollout `rbac.enforce_db` belum aman.
--   * policy — setiap tabel domain wajib punya pasangan policy tulis
--     restrictive milik matriks (rbac_insert_/rbac_update_/rbac_delete_).
--   * seed   — role bawaan wajib punya override terdaftar + baris izin.
--   * type   — profiles.role wajib text (role kustom bisa dipakai).
-- ============================================================

with expected(tbl) as (
  values
    ('students'), ('student_guardians'), ('teachers'), ('classes'),
    ('class_subjects'), ('grade_configs'), ('academic_years'), ('time_slots'),
    ('rooms'), ('subjects'), ('curriculum_cps'), ('curriculum_tps'),
    ('student_attendance'), ('subject_attendance'), ('teacher_attendance'),
    ('attendance_machines'), ('machine_attendance_logs'), ('assessments'),
    ('assessment_scores'), ('cbt_exams'), ('cbt_questions'), ('halaqah_groups'),
    ('halaqah_members'), ('halaqah_attendance'), ('tahfidz_records'),
    ('extracurriculars'), ('extracurricular_members'), ('ekskul_attendance'),
    ('books'), ('book_loans'), ('admissions'), ('inventory_items'),
    ('inventory_movements'), ('spp_components'), ('spp_obligations'),
    ('spp_payments'), ('savings_accounts'), ('savings_transactions'),
    ('official_letters'), ('counseling_logs'), ('counseling_participants'),
    ('health_logs'), ('health_medicines'), ('dorms'), ('gate_logs'),
    ('reports'), ('point_rules'), ('announcements'), ('graduation_checks'),
    ('cocurricular_dims'), ('cocurricular_scores'), ('cocurricular_sub_dims'),
    ('cocurricular_meeting_scores'), ('cocurricular_activities'), ('worship_items'),
    ('worship_scores'), ('worship_mastery'), ('schedules'), ('instruments'),
    ('instrument_responses'), ('student_monthly_reports'), ('student_semester_reports')
),
checks as (
  select
    'policy: ' || e.tbl as check_name,
    case
      when to_regclass('public.' || e.tbl) is null then 'SKIP (tabel tidak ada)'
      when (
        select count(*) from pg_policies p
        where p.schemaname = 'public'
          and p.tablename = e.tbl
          and p.permissive = 'RESTRICTIVE'
          and p.policyname in (
            'rbac_insert_' || e.tbl,
            'rbac_update_' || e.tbl,
            'rbac_delete_' || e.tbl
          )
      ) = 3 then 'PASS'
      else 'FAIL'
    end as result
  from expected e
),
role_checks as (
  select
    'seed: ' || r.key as check_name,
    case
      -- developer/admin selalu mendapat semua izin; penanda tidak relevan.
      when r.key in ('developer', 'admin') then 'PASS'
      -- pending = akun menunggu; nol izin adalah keadaan yang benar.
      when r.key = 'pending' then 'PASS'
      when not exists (select 1 from public.role_overrides o where o.role_key = r.key)
        then 'FAIL (tidak ada override)'
      when r.key in ('manager', 'teacher')
        and not exists (select 1 from public.role_permissions rp where rp.role_key = r.key)
        then 'FAIL (tanpa izin)'
      else 'PASS'
    end as result
  from public.roles r
  where r.key in ('developer', 'admin', 'manager', 'teacher', 'pending')
),
type_checks as (
  select
    'type: profiles.role' as check_name,
    case
      when exists (
        select 1 from information_schema.columns c
        where c.table_schema = 'public'
          and c.table_name = 'profiles'
          and c.column_name = 'role'
          and c.data_type = 'text'
      ) then 'PASS'
      else 'FAIL (masih enum)'
    end as result
)
select check_name, result
from (
  select * from checks
  union all select * from role_checks
  union all select * from type_checks
) t
where result <> 'PASS'
order by check_name;

-- Baris kosong = semua PASS. Bila ada baris di atas yang bukan `SKIP`,
-- jangan aktifkan `rbac.enforce_db` sebelum diperbaiki.
