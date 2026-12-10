-- ============================================================
-- 0148: `mass_returns` memakai soft delete (aturan 5: jangan hard delete
--       data operasional)
--
-- Temuan: `deleteMassReturn` di `extras/api.ts` menjalankan `.delete()`,
-- sementara tabel ini tidak punya `deleted_at`. Satu-satunya cara menghapus
-- adalah permanen: baris hilang, tanpa jejak siapa dan kapan.
--
-- Saat ini belum ada UI yang memanggil fungsi itu, tetapi begitu tab Izin
-- Keluar memakainya, jebakan ini aktif. Lebih murah ditutup sekarang.
--
-- Idempoten: `add column if not exists`, index dibuat ulang dengan predikat
-- `deleted_at is null` supaya daftar yang tampil tetap terlayani index.
-- ============================================================

alter table public.mass_returns
  add column if not exists deleted_at timestamptz;

-- Index lama tidak menyaring baris terhapus. Ganti dengan versi parsial agar
-- query daftar (`order by departure_at desc`) tetap memakai index setelah
-- soft delete dipakai.
drop index if exists public.mass_returns_departure_idx;
create index if not exists mass_returns_departure_idx
  on public.mass_returns (departure_at desc)
  where deleted_at is null;

comment on column public.mass_returns.deleted_at is
  'Soft delete. Baris tidak pernah dihapus permanen; semua pembacaan wajib menyaring deleted_at is null.';
