-- ============================================================
-- Verifikasi 0139–0141: koperasi, helpdesk, LMS per kelas
-- Read-only.
-- ============================================================

-- 1. Izin tabungan sudah berbasis matriks, bukan nama role.
select proname,
       position('has_permission(''savings:create'')' in prosrc) > 0 as pakai_izin
  from pg_proc
 where proname = 'savings_apply_txn'
   and pronamespace = 'public'::regnamespace;

-- 2. Checkout koperasi ada dan mengurangi stok.
select proname,
       position('stock = stock - p_quantity' in prosrc) > 0 as kurangi_stok
  from pg_proc
 where proname = 'coop_checkout'
   and pronamespace = 'public'::regnamespace;

-- 3. Komentar helpdesk + policy insert yang mengizinkan guru.
select tablename, policyname, cmd
  from pg_policies
 where schemaname = 'public' and tablename = 'helpdesk_comments'
 order by policyname;

select role_key, permission
  from public.role_permissions
 where role_key = 'teacher' and permission = 'helpdesk:create';

-- 4. LMS per kelas.
select column_name
  from information_schema.columns
 where table_schema = 'public'
   and table_name = 'lms_materials'
   and column_name = 'class_id';

select proname
  from pg_proc
 where pronamespace = 'public'::regnamespace
   and proname in ('lms_student_assignments', 'lms_public_assignments', 'lms_submit_assignment')
 order by proname;

-- 5. Fungsi daftar tugas boleh dipanggil anon.
select p.proname, p.proacl
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and p.proname in ('lms_student_assignments', 'lms_submit_assignment')
 order by p.proname;
