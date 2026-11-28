-- ------------------------------------------------------------
-- 0074: Peran anggota halaqah + tingkat Wafa santri
--
-- Latar (dari susunan kelompok nyata):
--   - Guru Pembimbing  = halaqah_groups.musyrif_id (sudah ada)
--   - Mentor Mudabbir  = SANTRI senior, 1-3 per kelompok, boleh tidak ada
--   - Mentor Munaqosyah= SANTRI yang sudah lulus Munaqosyah Wafa
--   - Anggota          = santri biasa
--
-- Semua peran di atas adalah anggota kelompok yang sama: mereka tetap ikut
-- presensi dan Buku Prestasi. `role` hanya membedakan label/pengurus, BUKAN
-- filter keanggotaan.
--
-- Tingkat Wafa disimpan di SANTRI, bukan di kelompok, karena tidak semua santri
-- naik tingkat (ada daftar "Belum Ujian Wafa" per santri).
--   Wafa 1..5 -> Bab Tajwid -> Gharib
--
-- Idempoten: aman dijalankan ulang.
-- ------------------------------------------------------------

do $$ begin
  create type public.halaqah_member_role as enum ('student', 'mudabbir', 'munaqosyah');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.wafa_level as enum (
    'wafa_1', 'wafa_2', 'wafa_3', 'wafa_4', 'wafa_5', 'tajwid', 'gharib'
  );
exception when duplicate_object then null; end $$;

-- Anggota lama otomatis menjadi 'student' sehingga data tidak berubah arti.
alter table public.halaqah_members
  add column if not exists role public.halaqah_member_role not null default 'student';

create index if not exists halaqah_members_role_idx
  on public.halaqah_members (group_id, role) where deleted_at is null;

alter table public.students
  add column if not exists wafa_level public.wafa_level,
  add column if not exists wafa_level_updated_at timestamptz;

create index if not exists students_wafa_level_idx
  on public.students (wafa_level) where deleted_at is null;

comment on column public.halaqah_members.role is
  'Peran dalam kelompok: student (anggota), mudabbir (mentor senior), munaqosyah (mentor lulus ujian Wafa). Semua tetap anggota aktif untuk presensi & prestasi.';

comment on column public.students.wafa_level is
  'Tingkat Wafa terakhir: wafa_1..wafa_5, tajwid, gharib. Null = belum terdata.';
