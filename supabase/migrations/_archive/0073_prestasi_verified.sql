-- ------------------------------------------------------------
-- 0073: Paraf Buku Prestasi pada setoran (tahfidz_records)
--
-- Keputusan: Buku Prestasi TIDAK memakai tabel baru. Sumber tunggal tetap
-- `tahfidz_records` (tab Setoran), sehingga rekap raport, tab Setoran, dan
-- buku prestasi selalu menunjukkan angka yang sama.
--
-- Yang ditambahkan hanya yang memang belum ada di setoran: PARAF.
--   verified_by : guru yang memaraf (bukan pencatat), null = belum diparaf
--   verified_at : waktu paraf
--   verified_note / coordinator_note tidak dipakai agar skema tetap ramping.
--
-- Idempoten: `if not exists` supaya aman dijalankan ulang.
-- ------------------------------------------------------------

alter table public.tahfidz_records
  add column if not exists verified_by uuid references public.teachers (id) on delete set null,
  add column if not exists verified_at timestamptz;

-- Mempercepat rekap per bulan per santri saat membaca buku prestasi.
create index if not exists tahfidz_verified_idx
  on public.tahfidz_records (verified_at) where verified_at is not null;

comment on column public.tahfidz_records.verified_by is
  'Guru yang memaraf setoran ini di Buku Prestasi. Null = belum diparaf.';
comment on column public.tahfidz_records.verified_at is
  'Waktu paraf. Diisi saat guru menyimpan/menandatangani baris buku prestasi.';
