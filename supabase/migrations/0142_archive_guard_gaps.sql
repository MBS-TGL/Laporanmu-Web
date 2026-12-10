-- ============================================================
-- 0139: tutup celah kontrak arsip (docs/ARCHIVE.md) pada tabel era 0100+
--
-- Yang ditemukan saat audit:
--   1) `tahfidz_targets`, `student_achievements`, `mass_returns` dibuat di
--      0103 dengan `academic_year_id`, tetapi TIDAK PERNAH dipasangi trigger
--      `guard_year`. Satu-satunya kemunculan `guard_year` di 0103 adalah di
--      komentar. Akibatnya mengunci tahun ajaran tidak membekukan ketiganya,
--      padahal target tahfidz dan prestasi ikut tercetak di rapor — jadi cetak
--      ulang arsip bisa berbeda dari yang difinalkan (ARCHIVE.md butir 4 & 7).
--   2) `asset_tickets`, `asset_loans`, `helpdesk_tickets`, `lms_submissions`
--      punya `academic_year_id` tanpa index, sehingga filter tahun melakukan
--      seq scan.
--   3) `student_achievements` dan `mass_returns` belum punya index tahun.
--
-- Catatan: ini BUKAN satu-satunya pelanggaran di repo. Tabel era pra-0100
-- (`classes`, `time_slots`, `student_enrollments`, `cocurricular_scores`,
-- `graduation_checks`, `grade_configs`) juga belum memenuhi seluruh checklist.
-- Itu sengaja tidak disentuh di sini karena mengunci tabel tersebut mengubah
-- perilaku admin yang sudah berjalan; perlu keputusan pemilik dulu.
--
-- Idempoten: backfill hanya menyentuh baris NULL, trigger di-drop dulu,
-- index memakai `if not exists`.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Backfill tahun untuk baris lama (ARCHIVE.md butir 10).
--    Dijalankan SEBELUM trigger dipasang; kalau tidak, baris pada tahun
--    terkunci akan ditolak oleh trigger yang baru saja dibuat.
-- ------------------------------------------------------------
update public.student_achievements sa
   set academic_year_id = public.resolve_academic_year(sa.achieved_at)
 where sa.academic_year_id is null;

update public.mass_returns mr
   set academic_year_id = public.resolve_academic_year(mr.departure_at::date)
 where mr.academic_year_id is null;

-- ------------------------------------------------------------
-- 2. Trigger penjaga tahun (tahun terkunci = read-only).
--    `tahfidz_targets` tidak punya kolom tanggal, jadi tahun wajib dikirim
--    klien dan hanya divalidasi (pola sama dengan `halaqah_assessments`).
--    Dua lainnya mengisi tahun otomatis dari tanggalnya.
-- ------------------------------------------------------------
drop trigger if exists trg_tahfidz_targets_year on public.tahfidz_targets;
create trigger trg_tahfidz_targets_year
  before insert or update or delete on public.tahfidz_targets
  for each row execute function public.guard_year();

drop trigger if exists trg_achievements_year on public.student_achievements;
create trigger trg_achievements_year
  before insert or update or delete on public.student_achievements
  for each row execute function public.guard_year('achieved_at');

drop trigger if exists trg_mass_returns_year on public.mass_returns;
create trigger trg_mass_returns_year
  before insert or update or delete on public.mass_returns
  for each row execute function public.guard_year('departure_at');

-- ------------------------------------------------------------
-- 3. Index tahun yang hilang (ARCHIVE.md butir 4 checklist).
-- ------------------------------------------------------------
create index if not exists student_achievements_year_idx
  on public.student_achievements (academic_year_id) where deleted_at is null;

create index if not exists mass_returns_year_idx
  on public.mass_returns (academic_year_id);

create index if not exists asset_tickets_year_idx
  on public.asset_tickets (academic_year_id) where deleted_at is null;

create index if not exists asset_loans_year_idx
  on public.asset_loans (academic_year_id) where deleted_at is null;

create index if not exists helpdesk_tickets_year_idx
  on public.helpdesk_tickets (academic_year_id) where deleted_at is null;

create index if not exists lms_submissions_year_idx
  on public.lms_submissions (academic_year_id) where deleted_at is null;
