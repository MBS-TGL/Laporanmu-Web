# Runbook Produksi: Arsip, Multi-Tenant, Analitik

Dipakai sebelum menerapkan `0098`–`0101` ke produksi. Jangan lompat langkah backup.

## 1. Backup dan restore drill

1. Pastikan backup otomatis/PITR aktif di project Supabase produksi.
2. Buat backup manual sebelum migrasi.
3. Restore backup ke project staging terpisah, bukan ke produksi.
4. Catat waktu backup dan waktu restore selesai.

## 2. Urutan migrasi

Jalankan satu per satu lewat SQL Editor, pilih **Run without RLS**:

1. `supabase/migrations/0098_analytics.sql`
2. `supabase/migrations/0099_...` (jika pekerjaan jabatan organisasi belum masuk)
3. `supabase/migrations/0100_school_settings_entity.sql`
4. `supabase/migrations/0101_integrity_job.sql`

`0100` mengubah PK `school_settings` dari boolean ke uuid. Setelah itu klien wajib memakai RPC `current_school_settings`/`save_school_settings`. Jangan menunda deploy klien terlalu lama setelah `0100`.

## 3. Verifikasi setelah migrasi

Jalankan `supabase/tests/preflight_production.sql`. Semua pemeriksaan harus memenuhi target di komentar file.

Tambahan manual:

```sql
select public.analytics_overview(null);        -- sebagai staf yang login
select * from public.current_school_settings();
select * from public.integrity_status();       -- developer/admin
```

## 4. Jadwal otomatis

Pastikan `pg_cron` aktif, lalu:

```sql
select cron.schedule('refresh-analytics', '0 18 * * *', 'select analytics.refresh_all()');
select cron.schedule('run-integrity', '30 17 * * *', 'select analytics.run_integrity()');

select jobid, jobname, schedule, active from cron.job
where jobname in ('refresh-analytics', 'run-integrity');
```

## 5. Smoke test aplikasi

- Login sebagai staf, pindah entity, pastikan data tidak bocor.
- Buka `/students?tab=alumni`, `/report-cards/archive`, `/reports?tab=analytics`.
- Finalkan satu rapor, coba edit (harus ditolak), lalu buka finalisasi sebagai admin.
- Cetak satu rapor lama setelah santri dipindah kelas; roster snapshot harus tetap lengkap.
- Simpan profil sekolah di entity A, pastikan entity B tidak berubah.
- Tekan **Segarkan** di tab Analitik, pastikan `refreshed_at` berubah.

## 6. Rollback

- `0098` dan `0101` aditif: bisa dibiarkan atau `drop schema analytics cascade` bila benar-benar perlu.
- `0100` mengubah PK. Rollback aman hanya dari backup; jangan mencoba mengubah balik ke boolean saat data sudah multi-baris.

## 7. Monitoring rutin

- `select * from analytics.refresh_state;` setiap hari.
- `select tabel, tahun_kosong, checked_at from analytics.integrity_log where checked_at = (select max(checked_at) from analytics.integrity_log) order by tahun_kosong desc;`
- Cek `cron.job_run_details` untuk kegagalan job.
- Pantau ukuran `analytics.integrity_log` (retensi 90 hari).

## 8. Uji DB di CI

Job `db-contract` di `.github/workflows/ci.yml` berjalan bila secret `SUPABASE_STAGING_DB_URL` diisi. Tanpa secret, job hanya menulis pesan dan dilewati.

Isi secret dengan connection string **staging**, bukan produksi. Job menjalankan:

1. `supabase/tests/ci_contract.sql` (read-only: RPC, matview, integritas tahun, PK uuid, job cron).
2. `supabase/tests/verify_multitenant.sql` (transaksi, berakhir ROLLBACK, gagal bila ada baris FAIL).

Jangan arahkan secret ke produksi: verifikasi multi-tenant membuat baris uji sementara dan menulis `public.verify_out` sebelum rollback.
