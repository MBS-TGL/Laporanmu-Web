-- ============================================================
-- 0133: 8 role unit kerja
--   treasurer   Bendahara
--   librarian   Pustakawan
--   gatekeeper  Satpam
--   facilities  Sarana & Prasarana
--   counselor   Guru BK
--   warden      Musyrif Asrama
--   admissions  PPDB
--   coach       Pembina Ekskul
--
-- Semua role satu kata, sesuai aturan penamaan.
--
-- Yang diubah:
--   1. Nilai enum app_role (profiles.role bertipe enum).
--   2. Baris tabel roles (label/warna/urutan).
--   3. role_permissions + role_overrides — HARUS sama persis dengan
--      DEFAULT_ROLES di src/shared/rbac/permissions.ts (dijaga
--      migration.test.ts).
--   4. is_staff() — dibuka untuk semua role non-pending supaya role
--      baru bisa membaca data; sebelumnya daftar nama role keras.
--   5. is_staff_writer() — daftar role diperluas. Policy RESTRICTIVE
--      per modul (0120) tetap yang menentukan modul mana boleh ditulis.
--   6. Mencabut counseling:read & health:read dari guru.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Enum
-- ------------------------------------------------------------
alter type public.app_role add value if not exists 'treasurer';
alter type public.app_role add value if not exists 'librarian';
alter type public.app_role add value if not exists 'gatekeeper';
alter type public.app_role add value if not exists 'facilities';
alter type public.app_role add value if not exists 'counselor';
alter type public.app_role add value if not exists 'warden';
alter type public.app_role add value if not exists 'admissions';
alter type public.app_role add value if not exists 'coach';

-- ------------------------------------------------------------
-- 2. Baris role
-- ------------------------------------------------------------
insert into public.roles (key, label, color, description, sort_order, is_locked) values
  ('treasurer',  'Bendahara',           'gold',     'Keuangan, tabungan, dan RKAS',                    60, false),
  ('librarian',  'Pustakawan',          'blue',     'Perpustakaan dan peminjaman buku',                61, false),
  ('gatekeeper', 'Satpam',              'volcano',  'Gerbang, izin keluar, dan kehadiran',             62, false),
  ('facilities', 'Sarana & Prasarana',  'cyan',     'Inventaris, tiket kerusakan, peminjaman aset',    63, false),
  ('counselor',  'Guru BK',             'magenta',  'Bimbingan konseling, disiplin, dan kesehatan',    64, false),
  ('warden',     'Musyrif Asrama',      'geekblue', 'Asrama, kehadiran, dan pembinaan',                65, false),
  ('admissions', 'PPDB',                'lime',     'Penerimaan santri baru',                          66, false),
  ('coach',      'Pembina Ekskul',      'orange',   'Ekstrakurikuler dan kehadirannya',                67, false)
on conflict (key) do nothing;

-- ------------------------------------------------------------
-- 3. Izin per role — sinkron dengan DEFAULT_ROLES
-- ------------------------------------------------------------
insert into public.role_permissions (role_key, permission)
select 'treasurer', p from unnest(array[
  'dashboard:read','tasks:read','announcements:read','helpdesk:read','helpdesk:create',
  'finance:read','finance:create','finance:update','finance:delete',
  'savings:read','savings:create','savings:update','savings:delete',
  'payroll:read','payroll:create','payroll:update','payroll:delete',
  'students:read','classes:read','academic_years:read','reports:read',
  'inventory:read','warning:read','documents:read','employees:read'
]::text[]) p
on conflict (role_key, permission) do nothing;

insert into public.role_permissions (role_key, permission)
select 'librarian', p from unnest(array[
  'dashboard:read','tasks:read','announcements:read','helpdesk:read','helpdesk:create',
  'library:read','library:create','library:update','library:delete',
  'students:read','classes:read','academic_years:read','reports:read'
]::text[]) p
on conflict (role_key, permission) do nothing;

insert into public.role_permissions (role_key, permission)
select 'gatekeeper', p from unnest(array[
  'dashboard:read','tasks:read','announcements:read','helpdesk:read','helpdesk:create',
  'gate:read','gate:create','gate:update','gate:delete',
  'leave_permit:read','students:read','classes:read','attendance:read',
  'warning:read','reports:read'
]::text[]) p
on conflict (role_key, permission) do nothing;

insert into public.role_permissions (role_key, permission)
select 'facilities', p from unnest(array[
  'dashboard:read','tasks:read','announcements:read','helpdesk:read','helpdesk:create',
  'inventory:read','inventory:create','inventory:update','inventory:delete',
  'finance:read','reports:read'
]::text[]) p
on conflict (role_key, permission) do nothing;

insert into public.role_permissions (role_key, permission)
select 'counselor', p from unnest(array[
  'dashboard:read','tasks:read','announcements:read','helpdesk:read','helpdesk:create',
  'counseling:read','counseling:create','counseling:update','counseling:delete',
  'discipline:read','health:read','attendance:read','students:read',
  'classes:read','reports:read','warning:read'
]::text[]) p
on conflict (role_key, permission) do nothing;

insert into public.role_permissions (role_key, permission)
select 'warden', p from unnest(array[
  'dashboard:read','tasks:read','announcements:read','helpdesk:read','helpdesk:create',
  'dorms:read','dorms:create','dorms:update','dorms:delete',
  'attendance:read','attendance:create','attendance:update','attendance:delete',
  'discipline:read','leave_permit:read','health:read','halaqah:read',
  'students:read','classes:read','reports:read'
]::text[]) p
on conflict (role_key, permission) do nothing;

insert into public.role_permissions (role_key, permission)
select 'admissions', p from unnest(array[
  'dashboard:read','tasks:read','announcements:read','helpdesk:read','helpdesk:create',
  'admissions:read','admissions:create','admissions:update','admissions:delete',
  'students:read','classes:read','academic_years:read','reports:read','documents:read'
]::text[]) p
on conflict (role_key, permission) do nothing;

insert into public.role_permissions (role_key, permission)
select 'coach', p from unnest(array[
  'dashboard:read','tasks:read','announcements:read','helpdesk:read','helpdesk:create',
  'ekskul:read','ekskul:create','ekskul:update','ekskul:delete',
  'attendance:read','students:read','classes:read','reports:read'
]::text[]) p
on conflict (role_key, permission) do nothing;

-- Role baru dikonfigurasi eksplisit: izin efektif dibaca dari baris di atas,
-- bukan dari default kode. Baris di atas sudah lengkap.
insert into public.role_overrides (role_key) values
  ('treasurer'), ('librarian'), ('gatekeeper'), ('facilities'),
  ('counselor'), ('warden'), ('admissions'), ('coach')
on conflict (role_key) do nothing;

-- Catatan BK dan UKS tidak lagi terbaca semua guru.
delete from public.role_permissions
 where role_key = 'teacher'
   and permission in ('counseling:read', 'health:read');

-- ------------------------------------------------------------
-- 4. is_staff(): semua role non-pending boleh membaca.
--    Sebelumnya daftar nama role keras, sehingga role baru tidak bisa
--    SELECT sama sekali meski punya izin.
-- ------------------------------------------------------------
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role::text <> 'pending'
  );
$$;

-- ------------------------------------------------------------
-- 5. is_staff_writer(): daftar role diperluas. Batas modul tetap
--    ditentukan policy RESTRICTIVE `rbac_*` dari 0120/0130–0132.
--    `teacher` sengaja tidak dimasukkan (perilaku lama dipertahankan).
-- ------------------------------------------------------------
create or replace function public.is_staff_writer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role::text in (
        'developer', 'admin', 'manager', 'pengurus',
        'treasurer', 'librarian', 'gatekeeper', 'facilities',
        'counselor', 'warden', 'admissions', 'coach'
      )
  );
$$;

notify pgrst, 'reload schema';
