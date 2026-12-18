-- ============================================================
-- 0177: Ikon kustom per kegiatan ekstrakurikuler
-- ============================================================
-- Aditif: kolom icon menyimpan kunci ikon dari katalog UI
-- (mis. 'futsal', 'badminton', 'archery'). Null berarti UI
-- memilih ikon otomatis dari nama kegiatan.
-- Penerapan: Supabase SQL Editor. Idempoten.
-- ============================================================

begin;

alter table public.extracurriculars
  add column if not exists icon text;

comment on column public.extracurriculars.icon is
  'Kunci ikon kegiatan dari katalog UI; null = deteksi otomatis dari nama';

commit;
