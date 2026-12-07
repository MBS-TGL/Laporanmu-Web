-- ============================================================
-- 0119: pgcrypto tidak ketemu dari fungsi presensi QR (42883)
--
-- Gejala di produksi:
--   "function hmac(text, text, unknown) does not exist (42883)"
--   saat menekan "Tampilkan QR" (RPC issue_qr_token).
--
-- Akar masalah: pgcrypto di Supabase dipasang di schema `extensions`,
-- sedangkan `issue_qr_token`/`scan_attendance_qr` (0111, 0114, 0118)
-- didefinisikan `set search_path = public`. Nama tanpa kualifikasi
-- (`hmac`, `digest`, `gen_random_bytes`) tidak di-resolve ke sana, jadi
-- PostgreSQL menganggap fungsinya tidak ada — bukan masalah izin.
--
-- Gotcha ini sudah pernah memakan korban di proyek ini: lihat
-- `_archive/0053_student_portal.sql` baris 57 & 64 ("search_path includes
-- extensions untuk digest() (gotcha pgcrypto)").
--
-- Perbaikan: cukup ubah konfigurasi search_path fungsi yang sudah ada.
-- Isi fungsi tidak ditulis ulang, jadi tidak ada risiko versi yang mundur
-- (0118 tetap yang terakhir untuk logika jeda/arah).
--
-- Idempoten. Penomoran 0119.
-- ============================================================

alter function public.issue_qr_token(uuid)
  set search_path = public, extensions;

alter function public.scan_attendance_qr(text, numeric, numeric, uuid)
  set search_path = public, extensions;

-- Fungsi biometrik (0115) memakai `pgp_sym_encrypt`/`pgp_sym_decrypt` dengan
-- setelan yang sama, jadi rapuh dengan cara identik. Guarded: bila migrasi
-- biometrik belum diterapkan di deployment ini, blok ini tidak menggagalkan
-- migrasi.
do $$
begin
  begin
    execute 'alter function public.enroll_face_template(uuid, text, text, smallint, smallint)'
      || ' set search_path = public, extensions';
  exception when undefined_function then null;
  end;
  begin
    execute 'alter function public.read_face_template(uuid)'
      || ' set search_path = public, extensions';
  exception when undefined_function then null;
  end;
end;
$$;

-- Verifikasi cepat: ketiga fungsi harus memakai search_path yang memuat
-- `extensions`. Jalankan setelah migrasi diterapkan.
--   select proname, proconfig from pg_proc
--   where proname in ('issue_qr_token', 'scan_attendance_qr');
