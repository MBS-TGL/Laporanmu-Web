-- ============================================================
-- 0135: rapikan nama constraint, index, dan sequence sisa "teacher"
-- ============================================================
-- Catatan penomoran: file ini sebelumnya bernama 0129_..., dan nomor 0129
-- sudah dipakai `0129_insights_overview.sql`. Dua sesi menulis migrasi secara
-- bersamaan sehingga nomornya bertabrakan; berkas ini dipindah ke ujung depan
-- (0129 -> 0135) agar unik. Isi SQL tidak berubah.
-- 0127 hanya me-rename constraint FK yang dipakai PostgREST sebagai petunjuk
-- embed (child -> employees). Constraint milik tabel itu sendiri masih bernama
-- lama:
--
--   teachers_pkey, teachers_profile_id_fkey, teachers_entity_id_fkey,
--   teachers_employee_category_fkey,
--   teacher_attendance_pkey, teacher_attendance_academic_year_id_fkey,
--   teacher_attendance_created_by_fkey, teacher_attendance_entity_id_fkey,
--   teacher_attendance_status_check
--
-- Nama-nama itu TIDAK memengaruhi perilaku: tidak ada kode maupun embed yang
-- merujuknya. Migrasi ini murni kerapian, dan aman karena rename constraint,
-- index, dan sequence hanya mengubah metadata (tidak menyentuh data).
--
-- Aman dijalankan ulang: setiap rename dijaga `if not exists (nama baru)`.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 0. Guard: harus setelah 0127.
-- ------------------------------------------------------------
do $$
begin
  if to_regclass('public.employees') is null then
    raise exception 'Tabel public.employees belum ada. Jalankan 0127 terlebih dahulu.';
  end if;
end $$;

-- ------------------------------------------------------------
-- 1. Constraint
--    `teacher` -> `employee` menghasilkan nama yang benar untuk keduanya:
--    teachers_pkey -> employees_pkey,
--    teacher_attendance_status_check -> employee_attendance_status_check.
-- ------------------------------------------------------------
do $$
declare
  v_rec record;
  v_new text;
  v_n   int := 0;
begin
  for v_rec in
    select c.conrelid, c.conname
      from pg_constraint c
     where c.connamespace = 'public'::regnamespace
       and c.conrelid <> 0
       and c.contype in ('p', 'f', 'u', 'c', 'x')
       and c.conname like '%teacher%'
  loop
    v_new := replace(v_rec.conname, 'teacher', 'employee');

    if exists (
      select 1 from pg_constraint
       where conrelid = v_rec.conrelid and conname = v_new
    ) then
      continue;
    end if;

    execute format('alter table %s rename constraint %I to %I',
                   v_rec.conrelid::regclass, v_rec.conname, v_new);
    v_n := v_n + 1;
  end loop;

  raise notice '0135: % constraint di-rename.', v_n;
end $$;

-- ------------------------------------------------------------
-- 2. Index
-- ------------------------------------------------------------
do $$
declare
  v_rec record;
  v_new text;
  v_n   int := 0;
begin
  for v_rec in
    select c.relname
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and c.relkind = 'i'
       and c.relname like '%teacher%'
  loop
    v_new := replace(v_rec.relname, 'teacher', 'employee');

    if exists (
      select 1 from pg_class
       where relname = v_new and relnamespace = 'public'::regnamespace
    ) then
      continue;
    end if;

    execute format('alter index public.%I rename to %I', v_rec.relname, v_new);
    v_n := v_n + 1;
  end loop;

  raise notice '0135: % index di-rename.', v_n;
end $$;

-- ------------------------------------------------------------
-- 3. Sequence (jarang ada karena PK memakai gen_random_uuid)
-- ------------------------------------------------------------
do $$
declare
  v_rec record;
  v_new text;
  v_n   int := 0;
begin
  for v_rec in
    select c.relname
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and c.relkind = 'S'
       and c.relname like '%teacher%'
  loop
    v_new := replace(v_rec.relname, 'teacher', 'employee');

    if exists (
      select 1 from pg_class
       where relname = v_new and relnamespace = 'public'::regnamespace
    ) then
      continue;
    end if;

    execute format('alter sequence public.%I rename to %I', v_rec.relname, v_new);
    v_n := v_n + 1;
  end loop;

  if v_n > 0 then
    raise notice '0135: % sequence di-rename.', v_n;
  end if;
end $$;

-- ------------------------------------------------------------
-- 4. Verifikasi: tidak boleh ada sisa nama lama.
-- ------------------------------------------------------------
do $$
declare
  v_left text;
begin
  select string_agg(conname, ', ') into v_left
    from pg_constraint
   where connamespace = 'public'::regnamespace
     and conname like '%teacher%';

  if v_left is not null then
    raise exception 'Sisa constraint bernama lama: %', v_left;
  end if;
end $$;

-- Index sisa: diperingatkan, bukan digagalkan. Rename constraint PK/UNIQUE
-- biasanya ikut me-rename index-nya; kalau tidak, index sisa tidak berbahaya
-- tetapi patut diketahui.
do $$
declare
  v_left text;
begin
  select string_agg(c.relname, ', ') into v_left
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relkind in ('i', 'S')
     and c.relname like '%teacher%';

  if v_left is not null then
    raise warning 'Masih ada index/sequence bernama lama: %', v_left;
  end if;
end $$;

-- ------------------------------------------------------------
-- 5. View: peringatan bila ada yang masih menunjuk tabel lama.
-- ------------------------------------------------------------
do $$
declare
  v_views text;
begin
  select string_agg(c.relname, ', ') into v_views
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relkind = 'v'
     and pg_get_viewdef(c.oid) ~ 'teachers\b';

  if v_views is not null then
    raise warning 'View masih menyebut nama lama dan perlu diperbaiki manual: %', v_views;
  end if;
end $$;

-- ------------------------------------------------------------
-- 6. Muat ulang cache skema PostgREST.
-- ------------------------------------------------------------
notify pgrst, 'reload schema';

commit;
