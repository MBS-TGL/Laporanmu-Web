-- ------------------------------------------------------------
-- 0072: Aturan poin khusus ibadah (ketertiban sholat)
--
-- Latar: raport bulanan punya satu kotak teks bebas untuk "Sholat", sehingga
-- ketertiban sholat tidak bisa dihitung, tidak bisa dibandingkan antar bulan,
-- dan tidak bisa direkap. Modul Poin (public.reports + public.point_rules)
-- sudah harian dan sudah dibaca raport (fetchBehaviorForMonth), jadi aturan
-- ibadah cukup ditambahkan di sana — tanpa tabel baru.
--
-- Hasil yang diharapkan di raport:
--   "11x Terlambat Sholat Fardhu, 7x Tidak Sholat Berjamaah, ..."
--
-- Idempoten: aman dijalankan ulang.
-- ------------------------------------------------------------

insert into public.point_rules (name, points, category) values
  ('Terlambat Sholat Fardhu', -2, 'Ibadah'),
  ('Tidak Sholat Berjamaah', -3, 'Ibadah'),
  ('Terlambat Sholat Dhuha/Malam', -2, 'Ibadah'),
  ('Meninggalkan Sholat', -10, 'Ibadah'),
  ('Terlambat Sholat Jumat', -2, 'Ibadah'),
  ('Tidak Mengikuti Dzikir Pagi/Petang', -2, 'Ibadah')
on conflict (name) where deleted_at is null do nothing;

-- Catatan: `category` hanya label pengelompokan di UI Poin; rekap raport
-- mengelompokkan berdasarkan `rule_name`, bukan kategori.
