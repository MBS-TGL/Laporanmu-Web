# Urutan Migrasi (kanonik)

Aturan: terapkan file di `supabase/migrations/` sesuai urutan nama secara leksikografis, satu per satu, lewat SQL Editor. Jangan `supabase db push` untuk proyek ini karena sebagian migrasi lama sudah diterapkan manual.

## Prefiks ganda (wajib urut abjad di dalam prefiks)

| Prefiks | Urutan benar | Catatan |
|---|---|---|
| 0021 | `0021_english_naming.sql`, lalu `0021_generate_pins.sql` | english_naming lebih dulu karena mengganti nama kolom/enum |
| 0073 | `0073_fix_generate_pins_ambiguity.sql`, lalu `0073_prestasi_verified.sql` | |
| 0074 | `0074_fix_generate_pins_conflict_target.sql`, lalu `0074_halaqah_roles_wafa_level.sql` | |
| 0078 | `0078_admin_wafa.sql`, lalu `0078_report_template.sql` | |
| 0079 | `0079_report_logo_bucket.sql`, lalu `0079_wafa_backfill.sql` | |

## Rentang arsip

| Prefiks | Isi |
|---|---|
| 0086 | `student_enrollments`, helper tahun, trigger sinkron |
| 0087 | tahun di rapor, absensi, nilai |
| 0088 | tahun di poin, tahfidz, wafa, halaqah, ekskul |
| 0089 | tahun di keuangan, tabungan, perpustakaan, layanan |
| 0090 | RPC kunci/buka tahun |
| 0091 | finalisasi rapor + snapshot |
| 0092 | multi-tenant hardening + tutup bypass finalisasi |
| 0093 | cakupan entity kelas 2 dan 3 (master + operasional) |
| 0094 | tahun ajaran untuk kalender, PPDB, CBT, suspensi, surat, absensi guru |
| 0095 | `nav_badges()` membaca sebagian angka dari `task_center()` (badge sidebar) |
| 0096 | perbaikan trigger finalisasi (invoker, bukan definer) |
| 0097 | `nav_badges()` menambah `attendance_missing` (kelas belum diisi hari ini) |
| 0098 | lapisan analitik: matview `analytics` + RPC overview + refresh |
| 0099 | unique index pemegang utama jabatan per entity + `resolve_signer` deterministik (perbaikan 0093) |
| 0100 | profil sekolah per entity (PK uuid + RPC `current_school_settings`/`save_school_settings`) |
| 0101 | job integritas arsip (`analytics.integrity_log` + RPC `integrity_status`) |
| 0104 | tracer alumni: `alumni_profiles`, `tracer_campaigns`, `tracer_responses`, RPC `tracer_start`/`tracer_submit`/`tracer_summary` |
| 0105 | **SALAH, sudah dijalankan**: `tracer_summary` mengabaikan respons kampanye terarsip, membuat `submitted` dan kolom kegiatan bertentangan. Diganti 0106 |
| 0106 | ralat 0105: `tracer_summary` hanya membaca `alumni_profiles` (satu sumber), `total_submitted + unknown_count = total_alumni` |

Catatan 0093: tabel yang belum ada di DB dilewati (mis. modul `academic_calendar_events` belum dimigrasikan). Jalankan ulang 0093 setelah modul tersebut diterapkan; file ini idempoten.

Catatan bentrok: ada pekerjaan paralel yang juga memakai prefiks `0093`, `0094`, `0096`, `0097`, dan `0098`. Sebelum menerapkan, pastikan file mana yang sudah masuk DB. Nomor bebas berikutnya: `0107` bila `0102`/`0103` sudah dipakai.

## Status fitur ini (persuratan & organisasi)

| File | Status |
|---|---|
| `0093_staff_positions_org.sql` | **sudah dijalankan** |
| `0094_office_letters.sql` | **sudah dijalankan** |
| `0099_primary_per_entity.sql` | **belum, perlu dijalankan** |

## Aturan ke depan

1. Nomor baru selalu `0097` dan seterusnya. Jangan memakai nomor yang sudah ada.
2. Jangan mengganti nama file yang sudah pernah diterapkan. Rename membuat alat migrasi menganggapnya migrasi baru.
3. Setiap file harus idempoten bila memungkinkan (`if not exists`, `create or replace`, `drop ... if exists`).
4. Setelah menambah migrasi, perbarui tabel di dokumen ini.
5. Jalankan verifikasi di `docs/ARCHIVE.md` setelah migrasi arsip.
