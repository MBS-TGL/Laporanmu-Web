-- 0124_perf_indexes.sql
--
-- Index untuk query yang benar-benar dipanggil halaman. Setiap index di bawah
-- dipasangkan dengan file:baris di kode yang menyebut table + kolomnya, dan
-- sudah diperiksa terhadap skema nyata (create table di `_archive/` + alter
-- table di migrasi lanjutan). Percobaan pertama file ini gagal karena memakai
-- `deleted_at` pada tabel yang tidak punya kolom itu:
--   spp_payments   -> tanpa deleted_at (lihat _archive/0046_keuangan_spp.sql:104)
--   leave_permits  -> tanpa deleted_at
--   reports        -> tanpa deleted_at (append-only, tak pernah dihapus)
--   gate_logs      -> tanpa deleted_at, dan kolom waktunya `occurred_at`, BUKAN
--                     `scanned_at`
-- Semua idempoten (if not exists) dan tidak menyentuh policy/RLS.
--
-- Index partial `where deleted_at is null` hanya dipakai pada tabel yang punya
-- kolom itu DAN query-nya memang selalu memfilternya.

-- ---------------------------------------------------------------
-- Absensi santri
-- attendance/api.ts:19-24 memfilter (class_id, year, month). Index yang ada
-- hanya (student_id, year, month) dan (year, month) — tanpa class_id, query
-- per kelas terpaksa memindai semua kelas pada bulan itu.
-- student_attendance memperoleh entity_id di 0092, tidak punya deleted_at.
-- ---------------------------------------------------------------
create index if not exists student_attendance_class_period_idx
  on public.student_attendance (class_id, year, month);

-- ---------------------------------------------------------------
-- Laporan perilaku
-- report-cards/api.ts:277-283 memfilter student_id + rentang reported_at
-- untuk feed rapor satu kelas. Index lama berdiri sendiri per kolom
-- (reports_student_idx, reports_reported_at_idx), jadi kombinasi filter+urut
-- belum terlayani satu index.
-- ---------------------------------------------------------------
create index if not exists reports_student_reported_idx
  on public.reports (student_id, reported_at desc);

-- Dashboard mengurutkan students.total_points (students/api.ts:136-138,
-- DashboardPage.tsx:92).
create index if not exists students_total_points_idx
  on public.students (total_points) where deleted_at is null;

-- Arsip alumni mengurutkan graduation_year (students/api.ts:151-162).
-- Kolomnya ditambahkan migrasi 0018, bukan di create table 0003.
create index if not exists students_graduation_year_idx
  on public.students (graduation_year) where deleted_at is null;

-- ---------------------------------------------------------------
-- Keuangan
-- finance/api.ts:82-85 mengurutkan spp_obligations.created_at desc; index yang
-- ada hanya (student_id), (academic_year_id), dan unique(period).
-- ---------------------------------------------------------------
create index if not exists spp_obligations_created_idx
  on public.spp_obligations (entity_id, created_at desc) where deleted_at is null;

-- finance/api.ts:174 mengurutkan spp_payments.paid_at desc; index yang ada
-- `spp_payments_paid_at_idx (paid_at)` belum menyertakan entity_id, dan tabel
-- ini TIDAK punya deleted_at.
create index if not exists spp_payments_paid_entity_idx
  on public.spp_payments (entity_id, paid_at desc);

-- ---------------------------------------------------------------
-- Perizinan
-- leave-permit/api.ts:14 mengurutkan created_at desc tanpa batas.
-- Index yang ada hanya (status) dan (leave_date desc); tanpa deleted_at.
-- ---------------------------------------------------------------
create index if not exists leave_permits_created_idx
  on public.leave_permits (created_at desc);

-- ---------------------------------------------------------------
-- Persuratan
-- office/api.ts:23-27 mengurutkan issued_date desc TANPA filter direction,
-- sehingga index (direction, issued_date desc) tidak terpakai untuk urutan.
-- Kolom `direction` baru ada di 0094.
-- ---------------------------------------------------------------
create index if not exists official_letters_issued_idx
  on public.official_letters (issued_date desc) where deleted_at is null;

-- ---------------------------------------------------------------
-- Gerbang
-- gate/api.ts:32-40 memfilter direction lalu mengurutkan occurred_at.
-- Kolom waktunya `occurred_at` (0005_gate.sql), bukan `scanned_at`.
-- ---------------------------------------------------------------
create index if not exists gate_logs_direction_occurred_idx
  on public.gate_logs (direction, occurred_at desc);

-- ---------------------------------------------------------------
-- Tahfidz
-- Index lama `tahfidz_student_idx (student_id, recorded_at desc)` TIDAK partial,
-- sementara query selalu memfilter deleted_at is null (halaqah/api.ts, extras).
-- Index partial memuat baris lebih sedikit dan tetap melayani filter+urut.
create index if not exists tahfidz_records_student_recorded_idx
  on public.tahfidz_records (student_id, recorded_at desc) where deleted_at is null;

-- ---------------------------------------------------------------
-- SENGAJA TIDAK DIBUAT
--
-- mutabaah_logs (entity_id, log_date desc)
--   Sudah ada sejak 0103_five_tabs.sql:39 dengan nama `mutabaah_entity_date_idx`.
--   Tabelnya memang punya deleted_at (ditambahkan 0108_kaih.sql:155), tetapi
--   index yang ada sudah melayani (entity_id, log_date) — menambah index
--   partial hanya menduplikasi dengan sedikit keuntungan.
--
-- Verifikasi manual setelah apply (staging):
--
--   explain analyze
--   select id, student_id, class_id, days from public.student_attendance
--   where class_id = '<uuid>' and year = 2026 and month = 12;
--   -- harapan: Index Scan using student_attendance_class_period_idx
--
--   explain analyze
--   select id from public.gate_logs
--   where direction = 'in' order by occurred_at desc limit 50;
--   -- harapan: Index Scan using gate_logs_direction_occurred_idx
-- ---------------------------------------------------------------

comment on index public.student_attendance_class_period_idx is
  'Perf 0124: query absensi per kelas-bulan (attendance/api.ts:19).';
comment on index public.reports_student_reported_idx is
  'Perf 0124: feed rapor per santri (report-cards/api.ts:277).';
