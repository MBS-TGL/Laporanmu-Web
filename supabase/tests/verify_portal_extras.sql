-- ============================================================
-- Verifikasi 0149 — ringkasan portal wali. Read-only.
-- ============================================================

-- 1. Fungsi ada dan bisa dipanggil anon.
select p.proname, p.proacl
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and p.proname = 'portal_extras';

-- 2. Isi fungsi memuat bagian yang dijanjikan.
select
  position('is_published and is_public' in prosrc) > 0 as pengumuman_publik,
  position('lms_submissions' in prosrc) > 0 as tugas_belum_kumpul,
  position('spp_payments' in prosrc) > 0 as tagihan_belum_lunas,
  position('leave_permits' in prosrc) > 0 as izin_keluar
  from pg_proc
 where pronamespace = 'public'::regnamespace and proname = 'portal_extras';

-- 3. Uji manual dengan akun santri sungguhan:
--    select public.portal_extras('KODE-REGISTRASI', 'PIN-SANTRI');
--    Harapan: JSON berisi student, announcements, assignments, invoices, permits.

-- 4. Pastikan data pendukung tidak kosong bila ingin hasil terlihat:
select
  (select count(*) from public.announcements where is_published and is_public) as pengumuman_publik,
  (select count(*) from public.lms_materials where kind = 'tugas' and deleted_at is null) as tugas,
  (select count(*) from public.spp_obligations where deleted_at is null) as kewajiban,
  (select count(*) from public.leave_permits) as izin;
