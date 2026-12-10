-- ============================================================
-- Verifikasi migrasi 0133 — 8 role unit kerja
-- Read-only.
-- ============================================================

-- 1. Nilai enum. Harus memuat 8 role baru.
select enumlabel
  from pg_enum e
  join pg_type t on t.oid = e.enumtypid
  join pg_namespace n on n.oid = t.typnamespace
 where n.nspname = 'public' and t.typname = 'app_role'
 order by e.enumsortorder;

-- 2. Baris roles. Harus 8 baris (13 total bila role bawaan ikut dihitung).
select key, label, color, sort_order
  from public.roles
 where key in (
   'treasurer', 'librarian', 'gatekeeper', 'facilities',
   'counselor', 'warden', 'admissions', 'coach'
 )
 order by sort_order;

-- 3. Jumlah izin per role baru. Tidak boleh 0.
select role_key, count(*) as izin
  from public.role_permissions
 where role_key in (
   'treasurer', 'librarian', 'gatekeeper', 'facilities',
   'counselor', 'warden', 'admissions', 'coach'
 )
 group by role_key
 order by role_key;

-- 4. Role baru ditandai dikonfigurasi.
select role_key from public.role_overrides
 where role_key in (
   'treasurer', 'librarian', 'gatekeeper', 'facilities',
   'counselor', 'warden', 'admissions', 'coach'
 )
 order by role_key;

-- 5. Guru tidak lagi punya izin BK & rekam medis. Harus 0 baris.
select role_key, permission
  from public.role_permissions
 where role_key = 'teacher'
   and permission in ('counseling:read', 'health:read');

-- 6. Helper role sudah diperbarui.
select proname, prosrc
  from pg_proc
 where proname in ('is_staff', 'is_staff_writer')
   and pronamespace = 'public'::regnamespace
 order by proname;

-- 7. Status penegakan matriks.
select key, enabled
  from public.feature_flags
 where key = 'rbac.enforce_db';
