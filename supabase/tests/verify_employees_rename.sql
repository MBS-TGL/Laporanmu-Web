-- ============================================================
-- Verifikasi setelah 0127 + 0128
-- Jalankan di Supabase SQL Editor. Tidak mengubah apa pun.
-- ============================================================

-- 1. Data pegawai utuh? Bandingkan dengan jumlah sebelum rename.
select count(*) as total_employees from public.employees;

-- 2. Tidak ada sisa kolom bernama lama.
--    Hasil harus KOSONG.
select table_name, column_name
  from information_schema.columns
 where table_schema = 'public'
   and column_name ~ 'teacher'
 order by table_name, column_name;

-- 3. Tabel & enum sudah bernama baru.
select to_regclass('public.employees')            as employees_table,
       to_regclass('public.employee_attendance') as attendance_table,
       to_regclass('public.teachers')             as old_teachers_table,   -- harus null
       to_regclass('public.teacher_attendance')   as old_attendance_table; -- harus null

-- 4. Izin sudah berpindah ke employees:*. Harus ada 4 baris untuk manager,
--    dan TIDAK ada baris teachers:*.
select role_key, permission
  from public.role_permissions
 where permission like 'employees:%' or permission like 'teachers:%'
 order by role_key, permission;

-- 5. Fungsi yang menyebut nama lama. Hasil harus KOSONG setelah 0128.
select p.oid::regprocedure::text as fungsi
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.prokind = 'f'
   and p.prosrc ~ '(public\.teachers\b|homeroom_teacher_id|\.teacher_id\b|original_teacher_id|substitute_teacher_id)';

-- 6. View yang menyebut nama lama. Hasil harus KOSONG.
select c.relname
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and c.relkind = 'v'
   and pg_get_viewdef(c.oid) ~ 'teachers\b';

-- 7. RLS aktif di tabel baru dan policy-nya ada.
select tablename, policyname, cmd
  from pg_policies
 where tablename in ('employees', 'employee_attendance')
 order by tablename, policyname;

-- 8. Constraint / index / sequence bernama lama. Harus KOSONG setelah 0129.
select 'constraint' as jenis, conname as nama
  from pg_constraint
 where connamespace = 'public'::regnamespace
   and conname ~ 'teacher'
union all
select 'index/sequence' as jenis, c.relname as nama
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and c.relkind in ('i', 'S')
   and c.relname ~ 'teacher'
order by jenis, nama;
