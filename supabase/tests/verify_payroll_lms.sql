-- ============================================================
-- Verifikasi 0137 (payroll) & 0138 (pengumpulan tugas)
-- Read-only.
-- ============================================================

-- 1. Tabel & kolom kunci ada.
select table_name, column_name, data_type
  from information_schema.columns
 where table_schema = 'public'
   and (
     (table_name = 'payroll_runs' and column_name in ('status', 'finalized_at', 'finalized_by'))
     or (table_name = 'payroll_items' and column_name = 'run_id')
     or (table_name = 'lms_materials' and column_name = 'due_at')
     or (table_name = 'lms_submissions' and column_name in ('material_id', 'student_id', 'score'))
   )
 order by table_name, column_name;

-- 2. Trigger kunci payroll & sinkron LMS.
select c.relname as tabel, t.tgname as trigger
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
 where not t.tgisinternal
   and c.relname in ('payroll_runs', 'payroll_items', 'lms_submissions')
 order by c.relname, t.tgname;

-- 3. Komponen gaji lama sudah punya periode. Harus 0.
select count(*) as item_tanpa_periode
  from public.payroll_items
 where run_id is null and deleted_at is null;

-- 4. Izin payroll untuk role berjalan.
select role_key, permission
  from public.role_permissions
 where role_key in ('manager', 'treasurer') and permission like 'payroll:%'
 order by role_key, permission;

-- 5. Policy tulis payroll memakai modul payroll (bukan employees).
select tablename, policyname, qual, with_check
  from pg_policies
 where schemaname = 'public'
   and tablename in ('payroll_runs', 'payroll_items')
   and policyname like 'rbac_%'
 order by tablename, policyname;

-- 6. RPC publik pengumpulan ada dan boleh dipanggil anon.
select p.proname, p.proacl
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and p.proname in ('lms_public_assignments', 'lms_submit_assignment')
 order by p.proname;

-- 7. Pengumpulan yang sudah masuk (kosong bila belum ada).
select s.submitted_at, st.name as santri, m.title as tugas, s.status, s.score
  from public.lms_submissions s
  join public.students st on st.id = s.student_id
  join public.lms_materials m on m.id = s.material_id
 where s.deleted_at is null
 order by s.submitted_at desc
 limit 20;
