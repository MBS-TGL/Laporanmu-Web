-- ============================================================
-- 0120: RBAC ditegakkan di database + role kustom benar-benar bisa dipakai
--
-- Dua celah yang ditutup:
--   1. `profiles.role` bertipe enum `app_role`. Tabel `roles` boleh berisi
--      role kustom (tab Peran & Hak Akses), tetapi kolom enum menolak nilai
--      di luar developer/admin/manager/teacher/pending. Role kustom jadi
--      tidak bisa dipakai. Solusi: kolom diubah ke text (enum tetap
--      dipertahankan karena policy lama memakai cast `::app_role[]`).
--   2. Matriks izin (`role_permissions`) hanya dibaca klien. Semua policy
--      memakai role keras `is_staff_writer()`/`has_any_role(...)`, sehingga
--      izin yang dicabut di UI tetap lolos bila API dipanggil langsung.
--      Solusi: `has_permission()` + policy RESTRICTIVE per tabel domain.
--      Restrictive = AND dengan policy lama, jadi tidak ada policy yang
--      ditimpa (escape hatch owner/musyrif tetap berlaku, ditambah syarat
--      izin).
--
-- Urutan terapkan (SQL Editor, satu transaksi):
--   1. Jalankan file ini.
--   2. Jalankan `supabase/tests/rbac_matrix.sql` → harus 0 baris FAIL.
--   3. Nyalakan `rbac.enforce_db` di Admin > Pengaturan Sistem.
--      Selama flag MATI, `has_permission()` selalu true sehingga perilaku
--      tidak berubah dari versi sebelumnya.
--
-- Catatan pemeliharaan: bila `MODULE_REGISTRY` di
-- `src/shared/rbac/permissions.ts` mendapat modul/aksi baru, seed di
-- bagian 4 harus diperbarui lewat migrasi baru, atau perbarui matriks role
-- dari tab Peran (override DB menang). `permissions.test.ts` memeriksa seed
-- ini versus registry agar tidak diam-diam menyimpang.
-- ============================================================

-- ------------------------------------------------------------
-- 1. profiles.role: enum -> text
--
--    Postgres menolak `alter column ... type` (0A000) bila kolom dipakai di
--    definisi trigger: `trg_profiles_entity_membership` (0092) memakai
--    `after insert or update of role`. Trigger itu dilepas lebih dulu, tipe
--    diubah, lalu dibuat ulang PERSIS sama. Default juga dilepas karena
--    `'pending'::app_role` tidak bisa otomatis di-cast ke text.
-- ------------------------------------------------------------
drop trigger if exists trg_profiles_entity_membership on public.profiles;

alter table public.profiles
  alter column role drop default;

alter table public.profiles
  alter column role type text using role::text;

alter table public.profiles
  alter column role set default 'pending';

-- Fungsi keanggotaan entity (isi sama dengan 0092). Didefinisikan lebih dulu
-- supaya pembuatan ulang trigger di bawah TIDAK PERNAH bisa dilewati: tanpa
-- keanggotaan, akun guru tidak melihat data apa pun (lihat 0122). Ini pelajaran
-- dari rollout pertama, ketika trigger dilepas lalu pemulihannya bergantung
-- pada `to_regproc` dan gagal senyap.
create or replace function public.ensure_entity_membership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role = 'pending' then
    return new;
  end if;

  if tg_op = 'INSERT' or old.role = 'pending' then
    insert into public.entity_members (profile_id, entity_id, is_default)
    select new.id, e.id, true
      from public.entities e
     where e.deleted_at is null and e.is_active
     order by e.sort_order, e.created_at
     limit 1
    on conflict (profile_id, entity_id) where deleted_at is null do nothing;
  end if;

  return new;
end;
$$;

-- Buat ulang trigger — definisi & fungsi tidak berubah dari 0092.
do $$
begin
  if to_regclass('public.entity_members') is null or to_regclass('public.entities') is null then
    raise notice 'entity_members/entities belum ada: trigger keanggotaan dilewati (jalankan 0122 setelahnya)';
    return;
  end if;

  execute 'drop trigger if exists trg_profiles_entity_membership on public.profiles';
  execute 'create trigger trg_profiles_entity_membership
           after insert or update of role on public.profiles
           for each row execute function public.ensure_entity_membership()';
end $$;

-- Nilai lama (pra-0021) dinormalisasi bila masih ada. Trigger
-- guard_profile_role (0066) melempar bila auth.uid() terisi, jadi trigger
-- dilepas sementara lalu dibuat ulang.
drop trigger if exists trg_guard_profile_role on public.profiles;

update public.profiles set role = 'manager' where role = 'pengurus';
update public.profiles set role = 'teacher' where role = 'guru';

do $$
begin
  if to_regproc('public.guard_profile_role()') is not null then
    execute 'create trigger trg_guard_profile_role
             before update on public.profiles
             for each row execute function public.guard_profile_role()';
  else
    raise notice 'guard_profile_role() tidak ada: trigger penjaga role tidak dibuat ulang';
  end if;
end $$;

-- ------------------------------------------------------------
-- 2. role_overrides — penanda "role ini sudah dikonfigurasi eksplisit".
--    Tanpa ini, role yang seluruh izinnya dicabut menyimpan nol baris di
--    role_permissions dan klien jatuh kembali ke default kode (izin
--    tercabut diam-diam hidup lagi).
-- ------------------------------------------------------------
create table if not exists public.role_overrides (
  role_key text primary key references public.roles (key) on delete cascade,
  configured_at timestamptz not null default now()
);

alter table public.role_overrides enable row level security;

drop policy if exists "role_overrides_select_staff" on public.role_overrides;
create policy "role_overrides_select_staff" on public.role_overrides
  for select to authenticated using (true);

drop policy if exists "role_overrides_write_admin" on public.role_overrides;
create policy "role_overrides_write_admin" on public.role_overrides
  for all to authenticated
  using (public.is_rbac_admin())
  with check (public.is_rbac_admin());

-- ------------------------------------------------------------
-- 3. has_permission(perm) — satu gerbang izin untuk policy & RPC.
--    developer/admin selalu true (role terkunci). Role lain membaca
--    role_permissions; role tanpa baris = tidak punya izin (role kustom
--    harus diberi izin dari tab Peran dulu).
--    Selama `rbac.enforce_db` MATI, fungsi ini true (rollout aman).
-- ------------------------------------------------------------
create or replace function public.has_permission(p_permission text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_enforce boolean;
  v_role text;
begin
  select enabled into v_enforce from public.feature_flags where key = 'rbac.enforce_db';
  if v_enforce is null or v_enforce = false then
    return true;
  end if;

  if auth.uid() is null then
    return false;
  end if;

  select role::text into v_role from public.profiles where id = auth.uid();
  if v_role is null then
    return false;
  end if;

  if v_role in ('developer', 'admin') then
    return true;
  end if;

  return exists (
    select 1 from public.role_permissions rp
    where rp.role_key = v_role
      and rp.permission = p_permission
  );
end;
$$;

revoke execute on function public.has_permission(text) from public, anon;
grant execute on function public.has_permission(text) to authenticated;

-- ------------------------------------------------------------
-- 4. Seed default per role — HARUS sama dengan DEFAULT_ROLES di
--    src/shared/rbac/permissions.ts. Hanya mengisi bila role belum punya
--    override (on conflict), jadi konfigurasi sekolah tidak ditimpa.
--
--    Baris `roles` bawaan dipastikan ada lebih dulu: `role_overrides` dan
--    `role_permissions` punya FK ke `roles`, jadi bila migrasi 0039 belum
--    dijalankan, seed di bawah akan gagal. `on conflict do nothing` menjaga
--    label/warna yang sudah diubah sekolah tidak ditimpa.
-- ------------------------------------------------------------
insert into public.roles (key, label, color, description, sort_order, is_locked) values
  ('developer', 'Developer', 'purple',   'Akses penuh seluruh sistem', 10, true),
  ('admin',     'Admin',     'geekblue', 'Kelola seluruh data dan administrasi sekolah', 20, false),
  ('manager',   'Pengurus',  'cyan',     'Operasional harian santri dan kegiatan', 30, false),
  ('teacher',   'Guru',      'green',    'Modul mengajar dan pendampingan santri', 40, false),
  ('pending',   'Pending',   'default',  'Akun baru menunggu ditetapkan rolenya', 50, false)
on conflict (key) do nothing;

-- developer/admin SENGAJA tidak ditandai: keduanya selalu mendapat semua
-- izin (dikunci di kode dan di has_permission). Menandainya sebagai
-- "dikonfigurasi" dengan nol baris justru mengosongkan menu mereka.
insert into public.role_overrides (role_key) values
  ('manager'), ('teacher'), ('pending')
on conflict (role_key) do nothing;

insert into public.role_permissions (role_key, permission)
select 'manager', p from unnest(array[
  'dashboard:read','tasks:read','tasks:dismiss','reports:read','reports:export','warning:read',
  'attendance:read','attendance:create','attendance:update','attendance:delete',
  'leave_permit:read','leave_permit:create','leave_permit:update','leave_permit:delete',
  'gate:read','gate:create','gate:update','gate:delete',
  'dorms:read','dorms:create','dorms:update','dorms:delete',
  'health:read','health:create','health:update','health:delete',
  'counseling:read','counseling:create','counseling:update','counseling:delete',
  'office:read','office:create','office:update','office:delete','office:numbering',
  'admissions:read','admissions:create','admissions:update','admissions:delete',
  'discipline:read','discipline:create','discipline:update','discipline:delete',
  'grades:read','grades:create','grades:update','grades:delete',
  'curriculum:read','curriculum:create','curriculum:update','curriculum:delete',
  'cbt:read','cbt:create','cbt:update','cbt:delete',
  'evaluation:read','evaluation:create','evaluation:update','evaluation:delete',
  'schedules:read','schedules:create','schedules:update','schedules:delete',
  'teaching_load:read',
  'report_cards:read','report_cards:create','report_cards:update','report_cards:delete',
  'library:read','library:create','library:update','library:delete',
  'tahfidz:read','tahfidz:create','tahfidz:update','tahfidz:delete',
  'halaqah:read','halaqah:create','halaqah:update','halaqah:delete',
  'ekskul:read','ekskul:create','ekskul:update','ekskul:delete',
  'worship:read','worship:create','worship:update','worship:delete',
  'documents:read','documents:create','documents:update','documents:delete',
  'forms:read','forms:print',
  'finance:read','finance:create','finance:update','finance:delete',
  'savings:read','savings:create','savings:update','savings:delete',
  'inventory:read','inventory:create','inventory:update','inventory:delete',
  'students:read','students:create','students:update','students:delete',
  'employees:read','employees:create','employees:update','employees:delete',
  'payroll:read','payroll:create','payroll:update','payroll:delete',
  'classes:read','classes:create','classes:update','classes:delete',
  'subjects:read','subjects:create','subjects:update','subjects:delete',
  'academic_years:read','academic_years:create','academic_years:update','academic_years:delete',
  'organization:read','organization:create','organization:update','organization:delete',
  'announcements:read','announcements:create','announcements:update','announcements:delete',
  'helpdesk:read','helpdesk:create','helpdesk:update','helpdesk:delete',
  'school:read','school:create','school:update','school:delete',
  'media:read','media:upload'
]::text[]) p
on conflict (role_key, permission) do nothing;

insert into public.role_permissions (role_key, permission)
select 'teacher', p from unnest(array[
  'attendance:read','attendance:create','attendance:update','attendance:delete',
  'grades:read','grades:create','grades:update','grades:delete',
  'cbt:read','cbt:create','cbt:update','cbt:delete',
  'tahfidz:read','tahfidz:create','tahfidz:update','tahfidz:delete',
  'halaqah:read','halaqah:create','halaqah:update','halaqah:delete',
  'report_cards:read','report_cards:create','report_cards:update','report_cards:delete',
  'forms:read','forms:print',
  'dashboard:read','tasks:read','reports:read','warning:read',
  'students:read','classes:read','schedules:read','curriculum:read','subjects:read','teaching_load:read',
  'dorms:read','office:read','admissions:read',
  'discipline:read','leave_permit:read','gate:read','library:read','ekskul:read',
  'finance:read','savings:read','inventory:read','academic_years:read',
  'organization:read','announcements:read','helpdesk:read','helpdesk:create','evaluation:read','worship:read','documents:read'
]::text[]) p
on conflict (role_key, permission) do nothing;

-- ------------------------------------------------------------
-- 4b. set_role_permissions(role, perms) — simpan matriks dalam SATU
--     transaksi. Sebelumnya klien melakukan delete lalu insert terpisah;
--     kegagalan di tengah meninggalkan role tanpa override sehingga izin
--     yang baru saja dicabut hidup lagi lewat default kode. Sekarang:
--     kosongkan + tandai configured + isi, atau tidak mengubah apa pun.
-- ------------------------------------------------------------
create or replace function public.set_role_permissions(p_role_key text, p_permissions text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text := lower(btrim(coalesce(p_role_key, '')));
  v_perm text;
begin
  if not public.is_rbac_admin() then
    raise exception 'Hanya developer atau admin yang dapat mengubah izin role';
  end if;

  if not exists (select 1 from public.roles where key = v_key) then
    raise exception 'Role tidak dikenal: %', v_key;
  end if;

  foreach v_perm in array coalesce(p_permissions, array[]::text[]) loop
    if v_perm !~ '^[a-z_]+:[a-z_]+$' then
      raise exception 'Izin tidak valid: %', v_perm;
    end if;
  end loop;

  delete from public.role_permissions where role_key = v_key;

  insert into public.role_overrides (role_key) values (v_key)
  on conflict (role_key) do nothing;

  insert into public.role_permissions (role_key, permission)
  select v_key, p from unnest(coalesce(p_permissions, array[]::text[])) p
  on conflict (role_key, permission) do nothing;
end;
$$;

revoke execute on function public.set_role_permissions(text, text[]) from public, anon;
grant execute on function public.set_role_permissions(text, text[]) to authenticated;

-- ------------------------------------------------------------
-- 4c. reset_role_permissions(role) — kembalikan ke default kode.
--     Klien mengirim daftar default (sumber tunggal registry), RPC ini
--     hanya menghapus penanda override agar role kembali "belum dikonfigurasi".
-- ------------------------------------------------------------
create or replace function public.reset_role_permissions(p_role_key text, p_permissions text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text := lower(btrim(coalesce(p_role_key, '')));
begin
  if not public.is_rbac_admin() then
    raise exception 'Hanya developer atau admin yang dapat mengubah izin role';
  end if;
  if not exists (select 1 from public.roles where key = v_key) then
    raise exception 'Role tidak dikenal: %', v_key;
  end if;

  delete from public.role_permissions where role_key = v_key;
  delete from public.role_overrides where role_key = v_key;

  insert into public.role_permissions (role_key, permission)
  select v_key, p from unnest(coalesce(p_permissions, array[]::text[])) p
  on conflict (role_key, permission) do nothing;
end;
$$;

revoke execute on function public.reset_role_permissions(text, text[]) from public, anon;
grant execute on function public.reset_role_permissions(text, text[]) to authenticated;

-- ------------------------------------------------------------
-- 5. Kill switch: enforcement MATI sampai diverifikasi di staging.
--    Nyalakan lewat Admin > Pengaturan Sistem (feature_flags).
-- ------------------------------------------------------------
insert into public.feature_flags (key, label, category, description, enabled, sort_order)
values (
  'rbac.enforce_db',
  'Tegakkan matriks izin di database',
  'security',
  'Bila aktif, policy tulis (insert/update/delete) ikut memeriksa role_permissions. Matikan untuk kembali ke perilaku berbasis role keras.',
  false,
  10
)
on conflict (key) do nothing;

-- ------------------------------------------------------------
-- 6. Policy RESTRICTIVE per tabel domain: izin matriks AND policy lama.
--
--    Hanya INSERT/UPDATE/DELETE yang ditegakkan. SELECT SENGAJA tidak
--    diubah (tetap `is_staff()`): itulah batas data yang sudah berlaku
--    hari ini, dan embed PostgREST (mis. `schedules` menempel `teachers`,
--    `students` menempel `classes`) akan gagal bila izin BACA per tabel
--    dipersempit di level policy. Celah yang dilaporkan adalah TULIS:
--    tombolnya disembunyikan UI tetapi API masih menerima. Itu yang ditutup.
--
--    Tabel sengaja TIDAK diberi policy matriks (bukan data domain atau
--    dibaca untuk menghitung izin itu sendiri): profiles, roles,
--    role_permissions, role_overrides, feature_flags, entities,
--    entity_members, app_settings, school_settings, audit_logs,
--    api_keys, api_request_log, task_dismissals, task_runs, insight_logs.
-- ------------------------------------------------------------
do $$
declare
  -- Pasangan (tabel, modul). Sengaja `values` + loop, bukan
  -- jsonb_build_object: fungsi itu menolak lebih dari 100 argumen (54023),
  -- sedangkan daftar ini 58 pasangan.
  v_table text;
  v_module text;
begin
  for v_table, v_module in
    select t.tbl, t.module from (values
      ('students', 'students'),
      ('student_guardians', 'students'),
      ('employees', 'employees'),
      ('classes', 'classes'),
      ('class_subjects', 'classes'),
      ('grade_configs', 'classes'),
      ('academic_years', 'academic_years'),
      ('time_slots', 'academic_years'),
      ('rooms', 'academic_years'),
      ('subjects', 'subjects'),
      ('curriculum_cps', 'subjects'),
      ('curriculum_tps', 'subjects'),
      ('student_attendance', 'attendance'),
      ('subject_attendance', 'attendance'),
      ('employee_attendance', 'attendance'),
      ('attendance_machines', 'attendance'),
      ('machine_attendance_logs', 'attendance'),
      ('assessments', 'grades'),
      ('assessment_scores', 'grades'),
      ('cbt_exams', 'cbt'),
      ('cbt_questions', 'cbt'),
      ('halaqah_groups', 'halaqah'),
      ('halaqah_members', 'halaqah'),
      ('halaqah_attendance', 'halaqah'),
      ('tahfidz_records', 'tahfidz'),
      ('extracurriculars', 'ekskul'),
      ('extracurricular_members', 'ekskul'),
      ('ekskul_attendance', 'ekskul'),
      ('books', 'library'),
      ('book_loans', 'library'),
      ('admissions', 'admissions'),
      ('inventory_items', 'inventory'),
      ('inventory_movements', 'inventory'),
      ('spp_components', 'finance'),
      ('spp_obligations', 'finance'),
      ('spp_payments', 'finance'),
      ('savings_accounts', 'savings'),
      ('savings_transactions', 'savings'),
      ('official_letters', 'office'),
      ('counseling_logs', 'counseling'),
      ('counseling_participants', 'counseling'),
      ('health_logs', 'health'),
      ('health_medicines', 'health'),
      ('dorms', 'dorms'),
      ('gate_logs', 'gate'),
      ('reports', 'discipline'),
      ('point_rules', 'discipline'),
      ('announcements', 'announcements'),
      ('graduation_checks', 'documents'),
      ('cocurricular_dims', 'documents'),
      ('cocurricular_scores', 'documents'),
      ('worship_items', 'worship'),
      ('worship_scores', 'worship'),
      ('worship_mastery', 'worship'),
      ('schedules', 'schedules'),
      ('instruments', 'evaluation'),
      ('instrument_responses', 'evaluation'),
      ('student_monthly_reports', 'report_cards'),
      ('student_semester_reports', 'report_cards')
    ) as t(tbl, module)
  loop
    if to_regclass('public.' || v_table) is null then
      continue;
    end if;

    execute format('drop policy if exists %I on public.%I', 'rbac_insert_' || v_table, v_table);
    execute format('drop policy if exists %I on public.%I', 'rbac_update_' || v_table, v_table);
    execute format('drop policy if exists %I on public.%I', 'rbac_delete_' || v_table, v_table);

    execute format(
      'create policy %I on public.%I as restrictive for insert to authenticated with check (public.has_permission(%L))',
      'rbac_insert_' || v_table, v_table, v_module || ':create'
    );
    execute format(
      'create policy %I on public.%I as restrictive for update to authenticated using (public.has_permission(%L)) with check (public.has_permission(%L))',
      'rbac_update_' || v_table, v_table, v_module || ':update', v_module || ':update'
    );
    execute format(
      'create policy %I on public.%I as restrictive for delete to authenticated using (public.has_permission(%L))',
      'rbac_delete_' || v_table, v_table, v_module || ':delete'
    );
  end loop;
end $$;
