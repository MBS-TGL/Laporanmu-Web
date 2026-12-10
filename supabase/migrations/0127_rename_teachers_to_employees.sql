-- ============================================================
-- 0127: rename teachers -> employees
-- ============================================================
-- Cakupan: tabel, kolom FK, constraint, index, enum, policy, izin RBAC,
-- dan fungsi/trigger yang menyebut tabel atau kolom lama.
--
-- Data sudah terisi, jadi SEMUA pakai `alter ... rename` (metadata-only).
-- Tidak ada tabel yang di-drop dan dibuat ulang.
--
-- URUTAN PENTING: rename tabel/kolom HARUS mendahului pembuatan fungsi.
-- Fungsi `language sql` divalidasi saat CREATE (bukan saat dipanggil), sehingga
-- `create function ... join public.employees` gagal dengan 42P01 bila tabelnya
-- belum ada. Itu penyebab error pada versi pertama migrasi ini.
--
-- Yang sengaja TIDAK di-rename:
--   * kolom yang namanya berarti PERAN, bukan tabel: `musyrif_id`
--   * nilai enum jenis tugas ('guru' | 'pengabdian' | 'karyawan')
--   * `_archive/**` (riwayat migrasi)
--
-- Catatan: `_archive/0021_english_naming.sql` sudah mengubah nilai enum
-- `cuti` -> `on_leave`, jadi enum yang di-rename di bawah sudah bernilai
-- `active | inactive | on_leave` dan kode frontend cocok.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 0. Guard: jangan dijalankan dua kali / jangan salah database.
-- ------------------------------------------------------------
do $$
begin
  if to_regclass('public.teachers') is null
     and to_regclass('public.employees') is not null then
    raise exception 'Migrasi 0127 sudah pernah dijalankan: public.employees sudah ada. Tidak ada yang diubah.';
  end if;
  if to_regclass('public.teachers') is null
     and to_regclass('public.employees') is null then
    raise exception 'Tabel public.teachers tidak ditemukan. Periksa database yang dituju.';
  end if;
end $$;

-- ------------------------------------------------------------
-- 1. Izin RBAC (data, bukan skema)
--    `role_permissions` menyimpan izin hasil seed 0120.
--    `role_overrides` menyimpan matriks yang disunting admin.
-- ------------------------------------------------------------
update public.role_permissions
   set permission = replace(permission, 'teachers:', 'employees:')
 where permission like 'teachers:%';

do $$
begin
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'public'
       and table_name = 'role_overrides'
       and column_name = 'permissions'
  ) then
    update public.role_overrides
       set permissions = (
         select coalesce(array_agg(replace(p, 'teachers:', 'employees:')), '{}')
           from unnest(permissions) p
       )
     where exists (select 1 from unnest(permissions) p where p like 'teachers:%');
  end if;
end $$;

-- ------------------------------------------------------------
-- 2. Policy lama: nama policy TIDAK ikut berubah saat tabel di-rename, dan
--    policy harus dilepas SEBELUM tabel di-rename.
-- ------------------------------------------------------------
drop policy if exists "teachers_select" on public.teachers;
drop policy if exists "teachers_insert" on public.teachers;
drop policy if exists "teachers_update" on public.teachers;
drop policy if exists "teachers_delete" on public.teachers;
drop policy if exists "rbac_insert_teachers" on public.teachers;
drop policy if exists "rbac_update_teachers" on public.teachers;
drop policy if exists "rbac_delete_teachers" on public.teachers;

-- ------------------------------------------------------------
-- 3. Tabel induk
-- ------------------------------------------------------------
alter table public.teachers rename to employees;

-- ------------------------------------------------------------
-- 4. Kolom FK di tabel anak (semua yang merujuk teachers.id)
-- ------------------------------------------------------------
alter table public.classes            rename column homeroom_teacher_id to homeroom_employee_id;
alter table public.class_subjects     rename column teacher_id to employee_id;
alter table public.schedules          rename column teacher_id to employee_id;
alter table public.substitution_logs  rename column original_teacher_id to original_employee_id;
alter table public.substitution_logs  rename column substitute_teacher_id to substitute_employee_id;
alter table public.tahfidz_records    rename column teacher_id to employee_id;
alter table public.tahfidz_records    rename column verified_by to verified_by_employee;
alter table public.position_assignments rename column teacher_id to employee_id;
alter table public.halaqah_assessments rename column teacher_id to employee_id;
alter table public.attendance_events  rename column teacher_id to employee_id;
alter table public.extracurriculars   rename column coach_id to coach_employee_id;
alter table public.teacher_attendance rename column teacher_id to employee_id;

-- ------------------------------------------------------------
-- 5. Tabel turunan
-- ------------------------------------------------------------
alter table public.teacher_attendance rename to employee_attendance;

-- ------------------------------------------------------------
-- 6. Enum
-- ------------------------------------------------------------
alter type public.teacher_status rename to employee_status;

-- ------------------------------------------------------------
-- 7. Index bernama manual
--    Dijaga `if exists`: nama index bisa berbeda bila deployment dibuat
--    dengan versi skema yang lain. Rename yang gagal akan menggagalkan
--    seluruh transaksi, jadi penjagaan ini penting.
-- ------------------------------------------------------------
do $$ begin
  if exists (select 1 from pg_class where relname = 'teachers_nbm_active_unique') then
    alter index public.teachers_nbm_active_unique rename to employees_nbm_active_unique;
  end if;
  if exists (select 1 from pg_class where relname = 'teachers_name_active_idx') then
    alter index public.teachers_name_active_idx rename to employees_name_active_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'teachers_status_active_idx') then
    alter index public.teachers_status_active_idx rename to employees_status_active_idx;
  end if;
end $$;

do $$ begin
  -- Index opsional dari migrasi lain; lewati bila tidak ada.
  if exists (select 1 from pg_class where relname = 'teachers_type_idx') then
    alter index public.teachers_type_idx rename to employees_type_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'teachers_pinned_idx') then
    alter index public.teachers_pinned_idx rename to employees_pinned_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'teachers_entity_idx') then
    alter index public.teachers_entity_idx rename to employees_entity_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'teachers_category_idx') then
    alter index public.teachers_category_idx rename to employees_category_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'teachers_rfid_idx') then
    alter index public.teachers_rfid_idx rename to employees_rfid_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'teachers_rfid_entity_unique') then
    alter index public.teachers_rfid_entity_unique rename to employees_rfid_entity_unique;
  end if;
  if exists (select 1 from pg_class where relname = 'teachers_name_trgm_idx') then
    alter index public.teachers_name_trgm_idx rename to employees_name_trgm_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'teachers_nbm_trgm_idx') then
    alter index public.teachers_nbm_trgm_idx rename to employees_nbm_trgm_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'teachers_subject_trgm_idx') then
    alter index public.teachers_subject_trgm_idx rename to employees_subject_trgm_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'schedules_teacher_active_idx') then
    alter index public.schedules_teacher_active_idx rename to schedules_employee_active_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'class_subjects_teacher_idx') then
    alter index public.class_subjects_teacher_idx rename to class_subjects_employee_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'position_assignments_teacher_idx') then
    alter index public.position_assignments_teacher_idx rename to position_assignments_employee_idx;
  end if;
end $$;

-- Constraint unik & check yang menyebut kolom lama
do $$ begin
  if exists (select 1 from pg_constraint where conname = 'teacher_attendance_unique') then
    alter table public.employee_attendance
      rename constraint teacher_attendance_unique to employee_attendance_unique;
  end if;
  if exists (select 1 from pg_constraint where conname = 'attendance_event_subject_check') then
    alter table public.attendance_events
      drop constraint attendance_event_subject_check;
    alter table public.attendance_events
      add constraint attendance_event_subject_check
      check (student_id is not null or employee_id is not null);
  end if;
end $$;

-- Nama constraint FK tidak ikut berubah saat tabel/kolom di-rename. Nama ini
-- dipakai PostgREST sebagai petunjuk embed (`employees!<fk>(...)`), jadi wajib
-- diselaraskan. Dijaga `if exists` karena sebagian deployment mungkin belum
-- punya salah satunya.
do $$
declare
  v_pairs text[][] := array[
    ['classes',              'classes_homeroom_teacher_id_fkey',        'classes_homeroom_employee_id_fkey'],
    ['schedules',            'schedules_teacher_id_fkey',               'schedules_employee_id_fkey'],
    ['class_subjects',       'class_subjects_teacher_id_fkey',          'class_subjects_employee_id_fkey'],
    ['employee_attendance',  'teacher_attendance_teacher_id_fkey',      'employee_attendance_employee_id_fkey'],
    ['substitution_logs',    'substitution_logs_original_teacher_id_fkey',   'substitution_logs_original_employee_id_fkey'],
    ['substitution_logs',    'substitution_logs_substitute_teacher_id_fkey', 'substitution_logs_substitute_employee_id_fkey'],
    ['tahfidz_records',      'tahfidz_records_teacher_id_fkey',         'tahfidz_records_employee_id_fkey'],
    ['tahfidz_records',      'tahfidz_records_verified_by_fkey',        'tahfidz_records_verified_by_employee_fkey'],
    ['position_assignments', 'position_assignments_teacher_id_fkey',    'position_assignments_employee_id_fkey'],
    ['halaqah_assessments',  'halaqah_assessments_teacher_id_fkey',     'halaqah_assessments_employee_id_fkey'],
    ['attendance_events',    'attendance_events_teacher_id_fkey',       'attendance_events_employee_id_fkey'],
    ['extracurriculars',     'extracurriculars_coach_id_fkey',          'extracurriculars_coach_employee_id_fkey']
  ];
  i int;
begin
  for i in 1 .. array_length(v_pairs, 1) loop
    -- v_pairs[i] = [tabel, nama_lama, nama_baru]
    if exists (select 1 from pg_constraint where conname = v_pairs[i][3]) then
      continue;
    end if;
    if exists (select 1 from pg_constraint where conname = v_pairs[i][2]) then
      execute format('alter table public.%I rename constraint %I to %I',
                     v_pairs[i][1], v_pairs[i][2], v_pairs[i][3]);
    end if;
  end loop;
end $$;

-- ------------------------------------------------------------
-- 8. Trigger
-- ------------------------------------------------------------
do $$ begin
  if exists (select 1 from pg_trigger where tgname = 'trg_teachers_updated_at') then
    alter trigger trg_teachers_updated_at on public.employees rename to trg_employees_updated_at;
  end if;
  if exists (select 1 from pg_trigger where tgname = 'trg_teachers_entity') then
    alter trigger trg_teachers_entity on public.employees rename to trg_employees_entity;
  end if;
  if exists (select 1 from pg_trigger where tgname = 'trg_teacher_attendance_updated_at') then
    alter trigger trg_teacher_attendance_updated_at on public.employee_attendance
      rename to trg_employee_attendance_updated_at;
  end if;
  if exists (select 1 from pg_trigger where tgname = 'trg_teacher_attendance_year') then
    alter trigger trg_teacher_attendance_year on public.employee_attendance
      rename to trg_employee_attendance_year;
  end if;
end $$;

-- ------------------------------------------------------------
-- 9. Fungsi yang menyebut tabel/kolom lama.
--    DIJALANKAN SETELAH RENAME. Signature & guard SAMA dengan aslinya;
--    hanya nama objek yang berubah.
-- ------------------------------------------------------------

-- 9a. resolve_signer() — asal: 0123
create or replace function public.resolve_signer(
  p_position_key text,
  p_academic_year_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_year uuid := p_academic_year_id;
  v_row  record;
begin
  if not public.is_staff() then
    raise exception 'Tidak berwenang membaca struktur jabatan';
  end if;

  if v_year is null then
    select id into v_year
      from public.academic_years
     where is_active and deleted_at is null
      order by created_at desc
      limit 1;
  end if;

  if v_year is null then
    return jsonb_build_object('found', false, 'reason', 'Tahun ajaran belum ditetapkan');
  end if;

  select sp.key,
         sp.label,
         sp.label_ar,
         e.id   as employee_id,
         e.name as employee_name,
         e.nbm  as employee_nbm,
         pa.decree_no,
         pa.started_at
    into v_row
    from public.position_assignments pa
    join public.staff_positions sp on sp.id = pa.position_id
    join public.employees e on e.id = pa.employee_id
   where sp.key = p_position_key
     and pa.academic_year_id = v_year
     and pa.is_primary
     and pa.deleted_at is null
     and sp.deleted_at is null
     and e.deleted_at is null
     and (pa.entity_id is null or pa.entity_id = public.current_entity_id())
   order by (pa.entity_id is not null) desc, pa.created_at
   limit 1;

  if not found then
    return jsonb_build_object(
      'found', false,
      'reason', format('Jabatan %s belum ditetapkan untuk tahun ajaran ini', p_position_key)
    );
  end if;

  -- `teacher_id` dipertahankan sebagai kunci keluaran lama agar pemanggil
  -- (cetak rapor) tidak perlu berubah; nilainya identitas pegawai.
  return jsonb_build_object(
    'found', true,
    'teacher_id', v_row.employee_id,
    'employee_id', v_row.employee_id,
    'name', v_row.employee_name,
    'nbm', v_row.employee_nbm,
    'title_id', v_row.label,
    'title_ar', v_row.label_ar,
    'decree_no', v_row.decree_no,
    'started_at', v_row.started_at,
    'academic_year_id', v_year
  );
end;
$$;

-- 9b. Helper RLS — asal: 0024. Join `profiles` lewat `e.id`, bukan `profile_id`.
create or replace function public.is_homeroom_teacher(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.classes c
    join public.employees e on e.id = c.homeroom_employee_id
    join public.profiles p on p.id = e.id
    where c.id = p_class_id
      and c.deleted_at is null
      and e.deleted_at is null
      and p.id = auth.uid()
  );
$$;

create or replace function public.is_class_subject_teacher(p_class_id uuid, p_subject_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.class_subjects cs
    join public.employees e on e.id = cs.employee_id
    join public.profiles p on p.id = e.id
    where cs.class_id = p_class_id
      and cs.subject_id = p_subject_id
      and cs.deleted_at is null
      and e.deleted_at is null
      and p.id = auth.uid()
  );
$$;

-- 9c. RPC kelas-mapel & penugasan — asal: 0024/0025.
--     Body disalin dari migrasi aslinya; perilaku & validasi role tetap sama.
create or replace function public.save_class_subjects(
  p_class_id uuid,
  p_academic_year_id uuid,
  p_rows jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row jsonb;
  v_subject_ids uuid[] := '{}';
begin
  if not exists (
    select 1 from public.profiles p
     where p.id = auth.uid()
       and p.role::text in ('developer', 'admin', 'pengurus', 'manager')
  ) then
    raise exception 'Hanya staff tertentu yang boleh mengatur mapel kelas';
  end if;

  if not exists (
    select 1 from public.classes where id = p_class_id and deleted_at is null
  ) then
    raise exception 'Kelas tidak ditemukan';
  end if;

  for v_row in select * from jsonb_array_elements(p_rows)
  loop
    insert into public.class_subjects (class_id, subject_id, employee_id, academic_year_id, kkm_override, deleted_at)
    values (
      p_class_id,
      (v_row->>'subject_id')::uuid,
      nullif(v_row->>'teacher_id', '')::uuid,
      p_academic_year_id,
      (v_row->>'kkm_override')::smallint,
      null
    )
    on conflict (class_id, subject_id, academic_year_id) where deleted_at is null
    do update set
      employee_id  = excluded.employee_id,
      kkm_override = excluded.kkm_override,
      deleted_at   = null;

    v_subject_ids := v_subject_ids || (v_row->>'subject_id')::uuid;
  end loop;

  update public.class_subjects
     set deleted_at = now()
   where class_id = p_class_id
     and academic_year_id = p_academic_year_id
     and deleted_at is null
     and subject_id <> all(v_subject_ids);
end;
$$;

create or replace function public.save_teacher_assignments(
  p_teacher_id uuid,
  p_academic_year_id uuid,
  p_rows jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row jsonb;
begin
  if not exists (
    select 1 from public.profiles p
     where p.id = auth.uid()
       and p.role::text in ('developer', 'admin', 'pengurus', 'manager')
  ) then
    raise exception 'Hanya staff tertentu yang boleh mengatur beban mengajar';
  end if;

  if not exists (
    select 1 from public.employees where id = p_teacher_id and deleted_at is null
  ) then
    raise exception 'Pegawai tidak ditemukan';
  end if;

  if not exists (
    select 1 from public.academic_years where id = p_academic_year_id and deleted_at is null
  ) then
    raise exception 'Tahun ajaran tidak ditemukan';
  end if;

  for v_row in select * from jsonb_array_elements(p_rows)
  loop
    if coalesce(v_row->>'assigned', 'true')::boolean then
      insert into public.class_subjects (class_id, subject_id, employee_id, academic_year_id, deleted_at)
      values (
        (v_row->>'class_id')::uuid,
        (v_row->>'subject_id')::uuid,
        p_teacher_id,
        p_academic_year_id,
        null
      )
      on conflict (class_id, subject_id, academic_year_id) where deleted_at is null
      do update set employee_id = p_teacher_id, deleted_at = null;
    else
      update public.class_subjects
         set deleted_at = now()
       where class_id = (v_row->>'class_id')::uuid
         and subject_id = (v_row->>'subject_id')::uuid
         and academic_year_id = p_academic_year_id
         and employee_id = p_teacher_id
         and deleted_at is null;
    end if;
  end loop;
end;
$$;

-- ------------------------------------------------------------
-- 10. Policy baru (nama & isi disesuaikan) — SALIN dari 0052, bukan disederhanakan.
--     `is_staff_writer()` dan filter `entity_id` wajib ada: keduanya yang
--     menjaga isolasi antar-lembaga (docs/ARCHIVE.md kontrak entity_scope).
-- ------------------------------------------------------------
alter table public.employees enable row level security;

create policy "employees_select" on public.employees
  for select to authenticated
  using (public.is_staff() and (entity_id is null or entity_id = public.current_entity_id()));
create policy "employees_insert" on public.employees
  for insert to authenticated with check (public.is_staff_writer());
create policy "employees_update" on public.employees
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());
create policy "employees_delete" on public.employees
  for delete to authenticated using (public.is_staff_writer());

-- Policy tabel anak ikut pindah bersama tabelnya (nama policy tidak berubah
-- saat `rename table`), jadi ganti namanya di sini agar konsisten.
do $$ begin
  if exists (select 1 from pg_policies where tablename = 'employee_attendance' and policyname = 'teacher_attendance_select') then
    alter policy "teacher_attendance_select" on public.employee_attendance rename to "employee_attendance_select";
  end if;
  if exists (select 1 from pg_policies where tablename = 'employee_attendance' and policyname = 'teacher_attendance_insert') then
    alter policy "teacher_attendance_insert" on public.employee_attendance rename to "employee_attendance_insert";
  end if;
  if exists (select 1 from pg_policies where tablename = 'employee_attendance' and policyname = 'teacher_attendance_update') then
    alter policy "teacher_attendance_update" on public.employee_attendance rename to "employee_attendance_update";
  end if;
  if exists (select 1 from pg_policies where tablename = 'employee_attendance' and policyname = 'teacher_attendance_delete') then
    alter policy "teacher_attendance_delete" on public.employee_attendance rename to "employee_attendance_delete";
  end if;
end $$;

-- Policy RBAC restrictive (0120) untuk tabel baru + kolom baru
do $$
declare
  v_table text;
  v_module text;
begin
  for v_table, v_module in
    select t.tbl, t.module from (values
      ('employees', 'employees'),
      ('employee_attendance', 'attendance')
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

-- ------------------------------------------------------------
-- 11. Muat ulang cache skema PostgREST (embed `employees(...)` baru terbaca)
-- ------------------------------------------------------------
notify pgrst, 'reload schema';

commit;
