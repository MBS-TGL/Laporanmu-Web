-- 0125_pg_trgm.sql
--
-- `ilike '%kata%'` tidak bisa memakai index B-tree dan selalu berakhir
-- sequential scan. GIN + pg_trgm mengubahnya menjadi index scan untuk
-- pencarian di awal maupun tengah kata.
--
-- Index di bawah hanya untuk kolom yang BENAR-BENAR dipakai `ilike`:
--   students.name / registration_code / nisn   -> students/api.ts:83, :428, :457
--   teachers.name / nbm / subject              -> teachers/api.ts:23, :233
--   classes.name                               -> classes/api.ts:25, :43
--   counseling_logs.complaint                  -> counseling/api.ts:36
-- Perpustakaan (books) TIDAK masuk daftar: pencarian bukunya dilakukan di
-- Select klien (library/components/BookForm.tsx:94), bukan `ilike` ke DB.
--
-- pg_trgm dipasang di schema `extensions` (supabase/migrations/README.md
-- aturan 6). Nama operator class WAJIB dikualifikasi dengan schema itu:
-- `search_path` pernyataan ini adalah default, yang tidak memuat `extensions`.
--
-- Tipe kolom sudah diperiksa `text` semua (0003_master_data.sql,
-- 0012_services.sql), jadi `gin_trgm_ops` valid.

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------
-- Santri
-- ---------------------------------------------------------------
create index if not exists students_name_trgm_idx
  on public.students using gin (name extensions.gin_trgm_ops)
  where deleted_at is null;

create index if not exists students_registration_code_trgm_idx
  on public.students using gin (registration_code extensions.gin_trgm_ops)
  where deleted_at is null;

create index if not exists students_nisn_trgm_idx
  on public.students using gin (nisn extensions.gin_trgm_ops)
  where deleted_at is null;

-- ---------------------------------------------------------------
-- Pegawai
-- ---------------------------------------------------------------
create index if not exists teachers_name_trgm_idx
  on public.teachers using gin (name extensions.gin_trgm_ops)
  where deleted_at is null;

create index if not exists teachers_nbm_trgm_idx
  on public.teachers using gin (nbm extensions.gin_trgm_ops)
  where deleted_at is null;

create index if not exists teachers_subject_trgm_idx
  on public.teachers using gin (subject extensions.gin_trgm_ops)
  where deleted_at is null;

-- ---------------------------------------------------------------
-- Kelas
-- ---------------------------------------------------------------
create index if not exists classes_name_trgm_idx
  on public.classes using gin (name extensions.gin_trgm_ops)
  where deleted_at is null;

-- ---------------------------------------------------------------
-- Bimbingan konseling
-- counseling_logs tidak punya deleted_at; catatan BK append-only.
-- `.or()` di api.ts:36 juga mencari student_name/counselor_name/diagnosis/
-- action_plan. Mulai dari kolom `complaint` (paling panjang isinya) sesuai
-- prinsip "satu per satu setelah EXPLAIN", bukan delapan sekaligus.
-- ---------------------------------------------------------------
create index if not exists counseling_logs_complaint_trgm_idx
  on public.counseling_logs using gin (complaint extensions.gin_trgm_ops);

-- ---------------------------------------------------------------
-- Verifikasi manual (staging). pg_trgm baru dipakai planner bila ambang
-- kemiripan/panjang pola menguntungkan; pola sangat pendek tetap seq scan
-- dan itu wajar.
--
--   explain analyze
--   select id, name from public.students
--   where name ilike '%ahmad%' and deleted_at is null;
--   -- harapan: Bitmap Index Scan on students_name_trgm_idx
--
-- Ongkos tulis: setiap index GIN memperlambat INSERT/UPDATE pada kolomnya.
-- Nama siswa/pegawai/kelas jarang diubah, jadi biayanya dapat diterima.
-- ---------------------------------------------------------------
