-- Kontrak integritas arsip.
-- Jalankan setelah migrasi 0094/0100. Hasil yang diharapkan: nol baris.
-- File ini sengaja tidak memakai transaction agar mudah dibaca di SQL Editor.

select tabel, tahun_kosong
  from public.archive_integrity()
 where tahun_kosong > 0
 order by tahun_kosong desc, tabel;

-- Status batch terakhir (jalankan sebagai developer/admin yang login).
-- select * from public.integrity_status();
