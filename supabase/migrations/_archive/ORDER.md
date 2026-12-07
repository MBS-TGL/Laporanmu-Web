# Urutan Migrasi (kanonik) — ARSIP

> **Status: DIARSIPKAN 2026-12-07.** Seluruh file `0001`–`0117` + backfill manual
> kini berada di `supabase/migrations/_archive/` (folder ini). Dokumen ini
> disimpan sebagai **catatan sejarah urutan** yang sudah diterapkan ke database
> produksi. Migrasi **baru** ditulis di `supabase/migrations/` (root, nomor
> `0118+`), bukan di sini.

Aturan asli: terapkan file di `supabase/migrations/` sesuai urutan nama secara leksikografis, satu per satu, lewat SQL Editor. Jangan `supabase db push` untuk proyek ini karena sebagian migrasi lama sudah diterapkan manual.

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
| 0102 | katalog 114 surah (`quran_surahs`) + `tahfidz_records.surah_number` + validasi rentang ayat |
| 0103 | lima tab (pengelompokan ulang navigasi) |
| 0104 | tracer alumni: `alumni_profiles`, `tracer_campaigns`, `tracer_responses`, RPC `tracer_start`/`tracer_submit`/`tracer_summary` |
| 0105 | **SALAH, sudah dijalankan**: `tracer_summary` mengabaikan respons kampanye terarsip, membuat `submitted` dan kolom kegiatan bertentangan. Diganti 0106 |
| 0106 | ralat 0105: `tracer_summary` hanya membaca `alumni_profiles` (satu sumber), `total_submitted + unknown_count = total_alumni` |
| 0107 | penilaian halaqah per surat: `halaqah_assessments` + `halaqah_assessment_items` (data penilaian, bukan tipe rapor baru) |
| 0108 | 7 KAIH: `mutabaah_habits`, `mutabaah_items`, perluasan `mutabaah_logs` (tahun ajaran, poin, soft delete), RPC `kaih_recap`/`kaih_student_detail` |
| 0109 | rekap prestasi: kolom `semester`, `achievement_type`, `attachment_url` di `student_achievements`, backfill + index |
| 0110 | kategori pegawai: `employee_categories` + kolom kelengkapan di `teachers` |
| 0111 | pengaturan presensi: `attendance_settings`, `attendance_qr_points`, `attendance_shifts`, `attendance_events`, RPC `issue_qr_token`/`scan_attendance_qr`/`attendance_monitor` |
| 0112 | guardrail biometrik: `biometric_consents`, `face_templates` (embedding terenkripsi), `face_audit`; mesin pengenalan belum aktif |
| 0113 | program kelas khusus (ICP) opsional: `programs` + `classes.program_id`, flag `module.icp` mati default |
| 0114 | **keamanan**: secret token QR pindah dari `app_settings` (terbaca semua staf) ke `attendance_qr_secret` tanpa policy baca; secret dirotasi, RPC issue/scan ditulis ulang |
| 0115 | kerangka enkripsi + retensi biometrik: kunci di `face_template_key` (tanpa policy baca), `biometric_retention`, RPC enroll/read/delete/revoke/purge (cron bila pg_cron ada) |
| 0116 | **keamanan**: cabut INSERT/UPDATE/DELETE tabel biometrik dari `authenticated`; SELECT `face_templates` dibatasi per kolom (tanpa ciphertext); RPC `record_biometric_consent` menggantikan INSERT langsung |
| 0117 | scan QR mengisi absensi harian: `sync_attendance_day` (hanya sel kosong — isian guru menang), `sync_attendance_events`, `scan_attendance_qr` versi baru |

Catatan 0093: tabel yang belum ada di DB dilewati (mis. modul `academic_calendar_events` belum dimigrasikan). Jalankan ulang 0093 setelah modul tersebut diterapkan; file ini idempoten.

**Jangan jalankan ulang `0111` setelah `0114`.** `0111` menulis secret QR ke
`app_settings` (terbaca semua staf); `0114` memindahkannya dan menghapus salinan
lama. Mengulang `0111` akan mengembalikan kebocoran itu. Bila perlu menyiapkan
ulang skema presensi, jalankan `0111` lalu `0114` berurutan.

Catatan bentrok: ada pekerjaan paralel yang juga memakai prefiks `0093`, `0094`, `0096`, `0097`, dan `0098`. Sebelum menerapkan, pastikan file mana yang sudah masuk DB. Nomor bebas berikutnya: `0115`.

## Status fitur ini (persuratan & organisasi)

| File | Status |
|---|---|
| `0093_staff_positions_org.sql` | **sudah dijalankan** |
| `0094_office_letters.sql` | **sudah dijalankan** |
| `0099_primary_per_entity.sql` | **belum, perlu dijalankan** |

## Status migrasi terakhir (diprobe 2026-12-05, bukan diasumsikan)

Diverifikasi langsung ke REST API proyek `ieckbzhpjehgwpjgdrwk`:

| Cek | Hasil |
|---|---|
| `quran_surahs` (0102) | ada |
| `halaqah_assessments`, `halaqah_assessment_items` (0107) | ada |
| `mutabaah_habits` (0108) | ada |
| `student_achievements.semester`, `.achievement_type` (0109) | ada |
| `employee_categories` (0110) | ada |
| `attendance_settings` (0111) | ada |
| `face_templates` (0112) | ada |
| `programs` (0113) | ada |
| `attendance_qr_secret` + RPC `issue_qr_token`/`scan_attendance_qr` (0114) | ada, `_attendance_qr_secret` menolak `anon` (42501) |
| `app_settings['attendance.qr_secret']` | **sudah dihapus** (0114 berjalan benar) |

Pelajarannya: probe dengan kolom yang salah (mis. `select=id` pada tabel ber-PK
`singleton`) menghasilkan 400 yang mudah disalahartikan sebagai "tabel tidak
ada". Selalu bandingkan dengan probe negatif (nama fungsi/tabel karangan) yang
harus memberi 404 `PGRST202`.

Data lama untuk backfill `extras.hafalan_note` -> `extras.oral_juz`: **0 baris**.
`supabase/migrations/_manual_hafalan_note_backfill.sql` tidak perlu dijalankan
untuk proyek ini. Periksa ulang bila kelak ada database berisi rapor lisan lama.

## Aturan ke depan

1. Migrasi baru ditulis di **root** `supabase/migrations/`, nomor lanjut `0118` dan seterusnya. Jangan menambah file baru di `_archive/`.
2. Jangan mengganti nama file yang sudah pernah diterapkan (termasuk yang ada di `_archive/`). Rename membuat alat migrasi menganggapnya migrasi baru.
3. Setiap file harus idempoten bila memungkinkan (`if not exists`, `create or replace`, `drop ... if exists`).
4. Jalankan manual lewat Supabase SQL Editor (proyek ini tidak memakai `supabase db push` untuk migrasi lama).
5. Jalankan verifikasi di `docs/ARCHIVE.md` setelah migrasi arsip.
