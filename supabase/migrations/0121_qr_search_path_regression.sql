-- ============================================================
-- 0121: pulihkan search_path `scan_attendance_qr` (regresi 0118)
--
-- Gejala: setelah 0118 dijalankan, `proconfig` tabel jadi
--   issue_qr_token     = {search_path=public, extensions}   (0119, benar)
--   scan_attendance_qr = {search_path=public}               (0118, salah)
-- sehingga scan QR gagal lagi dengan
--   function hmac(text, text, unknown) does not exist (42883)
--
-- Akar masalah: 0118 (dan 0114/0111 sebelumnya) menulis ulang fungsi lewat
-- `create or replace function ... set search_path = public`. DDL itu
-- MENGGANTI konfigurasi fungsi, bukan menambahkannya, jadi perbaikan
-- `alter function ... set search_path = public, extensions` dari 0119
-- terhapus ketika 0118 dijalankan.
--
-- Perbaikan: set ulang di sini, dan file 0118 sudah diperbaiki di sumbernya
-- supaya urutan menjalankan ulang tidak merusak lagi.
--
-- Idempoten. Penomoran 0121 (0120 dipakai migrasi RBAC sesi paralel).
-- ============================================================

alter function public.scan_attendance_qr(text, numeric, numeric, uuid)
  set search_path = public, extensions;

-- `issue_qr_token` sudah benar sejak 0119; diulang agar migrasi ini juga
-- memulihkan keadaan bila 0111/0114 pernah dijalankan ulang belakangan.
alter function public.issue_qr_token(uuid)
  set search_path = public, extensions;

-- Verifikasi setelah dijalankan (keduanya harus memuat `extensions`):
--   select proname, proconfig from pg_proc
--   where proname in ('issue_qr_token', 'scan_attendance_qr');
