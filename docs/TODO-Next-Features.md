# TODO — Fitur & Improvisasi Berikutnya

> **Dibuat:** 16 Desember 2026
> **Konteks:** setelah paket performa (landing tanpa antd, pemecahan tab per route,
> RPC dashboard/notifikasi, drawer detail, LoadingBlock). Dokumen ini adalah
> backlog fitur, **bukan** rencana implementasi yang sudah disetujui.
>
> **Cara pakai:** pilih satu item, tulis plan per-file (sesuai aturan plan-approval
> di `AGENTS.md`), baru kerjakan. Setelah selesai, ubah status di sini dan catat
> di `MEMORY.md`.
>
> **Status per 17 Desember 2026:** F1 Analitik Risiko sudah ada sebagai tab
> `/warnings?tab=analytics` (RPC `risk_trend`, migrasi 0173); dashboard sadar-peran
> belum. F2 Kunjungan & Penjemputan sudah ada sebagai tab `/leave-permit?tab=visits`
> dan `?tab=pickups` (migrasi 0176; validasi penjemput wajib identitas di tab).
> F3 Tes Seleksi, Daftar Ulang, Pengumuman sudah ada di `/admissions` (migrasi
> 0175, termasuk guard konversi ganda). F6 ekspor Dapodik/EMIS baru untuk roster
> santri di `/reports?tab=export`; pegawai/kelas/sarana belum. F4 dan F5 belum.
> Migrasi 0173–0176 **belum dijalankan** owner di Supabase SQL Editor.

---

## 0. Status serapan Sidikmu (jangan dibangun ulang)

Berdasarkan `docs/PRD-Sidikmu-Replacement.md` §3 dan pengecekan kode/migrasi,
modul inti Sidikmu **sudah digantikan**:

| Domain Sidikmu | Status di Laporanmu | Bukti |
|---|---|---|
| Nilai, bobot, leger, rapor | ADA | `/grades`, `/grades/leger`, RPC `generate_semester_grade` |
| Presensi siswa + mesin fingerprint/RFID | ADA | `/attendance`, `/attendance?tab=machines`, `ingest_machine_attendance` |
| Presensi guru, guru pengganti, beban mengajar | ADA | `/attendance?tab=employees`, `/schedules` (substitusi), `/employees?tab=workload` |
| Tabungan siswa + PIN petugas | ADA | `/savings`, `profile_pins`, RPC `verify_staff_pin` |
| BK, surat resmi, QR verifikasi | ADA | `/counseling`, `/office`, `/verify` |
| CBT + bank soal + monitoring | ADA | `/cbt`, `/exam` |
| PPDB internal → konversi santri | ADA | `/admissions`, RPC `convert_admission_to_student` |
| Portal wali | ADA (satu arah) | `/check`, `/portal` |
| AKPD / MBTI / Sosiometri / EDOM | ADA | `/instruments`, `evaluation/analysis.ts` |
| Cuti & dokumen pegawai | ADA | `0130_staff_leaves_documents.sql`, tab Cuti di `/employees` |
| Target tahfidz per periode | ADA | `extras/TahfidzTargetsTab.tsx`, tabel `tahfidz_targets` |

> **Catatan:** beberapa baris di `docs/PRD Laporanmu – Menu & Modul Baru SIAKAD.md`
> §1a masih menulis “BELUM” untuk item yang sudah ada (target tahfidz, cuti/dokumen
> pegawai, instrumen BK). Saat mengerjakan item di bawah, **cek kode dulu** dan
> perbarui tabel status PRD tersebut.

---

## 1. Backlog fitur (prioritas)

Urutan = rekomendasi batch. Semua item **tidak menambah menu sidebar baru**
kecuali disebutkan; detail masuk tab/drawer sesuai `AGENTS.md` dan `docs/UI-PATTERN.md`.

### F1 — Dashboard sadar-peran + analitik risiko · **P1 · kecil–sedang**

**Tujuan:** dashboard menampilkan ringkasan sesuai peran (mudir/pimpinan,
akademik/guru, keuangan, kesantrian) dan tren risiko, bukan angka yang sama untuk semua.

**Fondasi yang dipakai ulang**
- `student_stats()` (migrasi 0126), `insights_overview()` (0129),
  `dashboard_counts()`/`dashboard_ops()` (0128/0069), `student_warnings()` (0084),
  `task_center()` (0082).
- `src/features/dashboard/`, `src/features/insights/`, `src/shared/rbac/`.

**Lingkup**
- Komposisi kartu/chip per peran memakai `useRbac().can()`; tidak ada query baru
  kalau data sudah tersedia.
- Tab/section “Analitik Risiko”: tren santri berisiko per kelas/asrama (14/30 hari),
  daftar alasan terpicu, klik menuju `/warnings` atau drawer santri.
- Bila butuh agregat baru, buat **satu** RPC `risk_trend(p_days)` dengan
  `security invoker`; jangan tarik seluruh baris ke browser.

**Kriteria terima**
- Role tanpa `health:read` hanya melihat penanda umum (bukan detail medis).
- Angka kartu konsisten dengan `/warnings` dan `/students` (uji paritas).
- Tidak ada query tambahan yang berjalan untuk kartu yang tidak terlihat.

**Risiko:** definisi ambang berbeda antar halaman (Insights memakai `-25`, chip
Santri `-30`). Jangan menyeragamkan tanpa keputusan produk.

---

### F2 — Kunjungan & Penjemputan wali · **P1 · sedang**

**Tujuan:** menutup satu-satunya modul operasional yang benar-benar kosong
(`PRD Menu & Modul Baru` §7.2): wali berkunjung / menjemput santri, divalidasi
di gerbang, tercatat dan bisa diaudit.

**Status:** belum ada tabel/kode `visits` atau `pickups`.

**Lingkup**
- Tabel baru (satu migrasi aditif):
  - `visits`: `entity_id`, `academic_year_id`, `student_id`, `visitor_name`,
    `relation`, `planned_at`, `status`, `officer_id`, `note`, audit + soft delete.
  - `pickups`: `entity_id`, `academic_year_id`, `leave_permit_id`, `student_id`,
    `picker_name`, `picker_relation`, `picker_id_number`, `proof_url`, `out_at`,
    `back_at`, `validated_by`.
- Tab **Kunjungan** dan **Penjemputan** di `/leave-permit` (bukan menu baru),
  karena satu domain “Izin & Penjemputan”.
- Alur: ajukan/catat → setujui → kode/QR → petugas `/gate` validasi →
  waktu keluar/kembali tercatat. **Jangan** membuat alur gerbang kedua.
- Notifikasi WA memakai `shared/api/wa.ts` yang sudah ada.
- Permission baru di `MODULE_REGISTRY`: `visit:read|create|update|delete`,
  `visit:approve`; aksi `gate:validate` pada modul `gate`.

**Kriteria terima**
- Penjemput tak terdaftar tidak bisa divalidasi.
- Semua validasi tercatat di `audit_logs`.
- Tabel baru mengikuti kontrak arsip (`docs/ARCHIVE.md`): `academic_year_id`,
  backfill, index, trigger `guard_year`/`guard_year_month`, RLS `entity_scope`.
- Kunjungan/penjemputan milik santri bisa dibuka dari drawer detail santri.

**Risiko:** jangan menduplikasi status `leave_permits` (`issued|departed|returned|
overdue|cancelled`) — penjemputan merujuk izin yang sama.

---

### F3 — PPDB lanjutan: Tes Seleksi, Daftar Ulang, Pengumuman · **P1 · sedang**

**Tujuan:** melengkapi pipeline internal PPDB yang sekarang baru Kotak Masuk,
Arsip, dan konversi.

**Fondasi:** `src/features/admissions/`, `admissions` + RPC
`convert_admission_to_student`, `/announcements`, `ImportWizard`/`ExportModal`.

**Lingkup**
- Tab di `/admissions`:
  1. **Tes Seleksi** — jadwal tes, daftar hadir, skor wawancara/tes, ranking.
  2. **Daftar Ulang** — checklist berkas (KK, akta, ijazah, foto), status lunas
     administrasi, tombol konversi ke santri (RPC existing).
  3. **Pengumuman** — hasil seleksi per gelombang; opsional kirim WA ke wali.
- Kolom/tabel baru seminimal mungkin (mis. `admission_tests`, `admission_scores`);
  jangan membuat tabel “pendaftar” kedua.
- Form pendaftaran publik **tetap** di website sekolah (non-goal PRD).

**Kriteria terima**
- Satu pendaftar tidak bisa dikonversi dua kali.
- Konversi tetap memakai RPC yang ada (tidak menduplikasi logika students).
- Skor tes bisa diekspor; keputusan status (`accepted|waitlist|rejected`) tercatat.

**Risiko:** volume musiman; hindari query tanpa limit pada daftar besar.

---

### F4 — Komunikasi wali ↔ sekolah (dua arah ringan) · **P2 · sedang**

**Tujuan:** portal wali berhenti satu arah. Wali bisa bertanya / mengonfirmasi,
staf bisa membalas, tanpa membuat akun wali.

**Fondasi:** sesi token `/portal` (12 jam) dan `/check` (kode registrasi + PIN),
pengumuman, WA, `audit_logs`.

**Lingkup**
- Tabel `portal_threads` + `portal_messages` (thread per santri), status baca,
  lampiran opsional di Storage.
- Wali: kirim pesan dari `/portal`; staf: balas dari drawer detail santri
  (tab “Pesan”) atau `/counseling`.
- Notifikasi: badge di sidebar/Topbar; opsional WA saat ada balasan.
- Rate limit kirim pesan (mis. per sesi) untuk mencegah spam.

**Kriteria terima**
- Wali hanya bisa melihat thread santri miliknya (RLS/token).
- Tidak ada field sensitif yang bocor ke wali (audit/pin/dll).
- Pesan baru muncul tanpa refresh berlebihan (polling hemat atau realtime terbatas).

**Risiko:** privasi & moderasi. Perlu keputusan: siapa boleh membaca/menghapus
thread, berapa lama retensi.

---

### F5 — Akreditasi & EDS · **P2 · besar**

**Tujuan:** bank bukti dan self-assessment per butir standar akreditasi
(tidak ada di Sidikmu, tapi P1 di target IA).

**Lingkup**
- Struktur standar/butir (bisa di-seed), status kelengkapan, tautan bukti ke
  `documents`/Storage, skor self-assessment, rekap per standar.
- Menu baru di grup **Mutu & Tata Kelola** hanya jika disetujui; alternatifnya
  tab di `/documents` atau `/reports`.

**Kriteria terima**
- Setiap butir punya penanggung jawab + status + bukti.
- Rekap bisa diekspor untuk visitasi.
- Read-only saat tahun/periode dikunci.

**Risiko:** cakupan besar dan berpotensi berubah mengikuti instrumen resmi.
Tulis spesifikasi saat fase dimulai (PRD §5 Fase G).

---

### F6 — Ekspor Dapodik/EMIS · **P2 · kecil–sedang**

**Tujuan:** memenuhi kebutuhan pelaporan pemerintah tanpa entri ulang.

**Lingkup**
- Template kolom resmi untuk santri, pegawai, kelas, dan sarana.
- Validasi field wajib (NISN, NIK, tanggal lahir, rombel, dll) + daftar baris gagal.
- Tombol ekspor di `/reports` atau `/employees`; memakai `ExportModal` dan pola
  `downloadXlsx` yang sudah ada.

**Kriteria terima**
- File yang dihasilkan bisa dibuka di template resmi tanpa rename kolom.
- Baris tidak valid dilaporkan, bukan dibuang diam-diam.

---

## 2. Improvisasi cepat (tanpa modul/menu baru)

| ID | Item | Fondasi | Catatan |
|---|---|---|---|
| Q1 | Editor ambang **Peringatan Dini** dari UI | `app_settings` key `warning.thresholds`, `/warnings` | Sekarang masih harus lewat DB |
| Q2 | Penanda `sensitive` + retensi default audit | `audit_logs`, `rotate_logs` | PRD §6.2; nilai sensitif tetap tidak disimpan |
| Q3 | Laporan terjadwal (harian/bulanan) | `ExportModal`, WA, `tasks` | Kirim ke wali/staf via layanan WA existing |
| Q4 | Konfirmasi “sudah dibaca” di portal | `/portal`, pengumuman/rapor | Meningkatkan kepercayaan wali |
| Q5 | Command palette aksi cepat | Pencarian Topbar, `useShortcuts` | Buat santri, catat poin, buka kelas |

---

## 3. Di luar lingkup (jangan dikerjakan tanpa keputusan pemilik)

- Payroll/BPJS penuh, proyeksi kas lanjutan (`PRD` §14).
- LMS/e-learning penuh (nilai tambah besar, tapi berat; PRD menyebut out-of-scope).
- Proctoring kamera/AI untuk CBT.
- Aplikasi mobile native.
- Migrasi riwayat nilai historis dari Sidikmu.

Kandidat besar lain yang masih kosong di target IA (P3, tunggu flag/keputusan):
Koperasi & Kantin, ZIS/Wakaf, RKAS, Rapat & Notulen, SOP/Dokumen Mutu,
Audit Internal, Kehidupan Pondok (jadwal harian/absensi malam/piket),
Acara & Kegiatan, Layanan Harian (makan/laundry), Sarpras (tiket kerusakan).

---

## 4. Checklist saat mulai satu item

1. Baca ulang: `AGENTS.md`, `docs/UI-PATTERN.md`, `docs/ARCHIVE.md`,
   `docs/GLOSSARY.md`, `MEMORY.md` (bagian performa & gotcha).
2. Cek duplikat: grep kode + `supabase/migrations` sebelum menulis tabel.
3. Cek nomor migrasi terakhir (`ls supabase/migrations`) — nomor bisa bertabrakan
   dengan sesi lain.
4. Tabel baru: `entity_id`, RLS `current_entity_id()`, `academic_year_id` +
   trigger tahun bila terikat periode, audit untuk aksi sensitif.
5. Permission baru masuk `MODULE_REGISTRY`; menu/tab lewat `navItems.tsx`/TabBar,
   bukan baris sidebar baru bila cukup tab.
6. Satu domain = satu route + `?tab=`; detail = drawer; daftar besar wajib
   paginasi server.
7. Verifikasi: `tsc -b`, eslint file yang disentuh, unit test logika murni,
   `npm run build`, dan `measure-bundle --check` (jaga first-load).
8. Setelah selesai: perbarui status di dokumen ini, tabel §1a PRD terkait, dan
   catat keputusan/gotcha di `MEMORY.md`.

---

## 5. Pertanyaan terbuka untuk pemilik

1. Prioritas bisnis: akreditasi/EDS vs komunikasi wali vs PPDB lanjutan?
2. Untuk komunikasi wali: retensi thread dan siapa yang boleh menghapus?
3. Untuk penjemputan: apakah penjemput harus selalu punya izin keluar
   (`leave_permits`) atau boleh penjemputan ad-hoc dengan persetujuan musyrif?
4. Format ekspor Dapodik/EMIS: mengikuti template resmi tahun berapa?
5. Apakah menu **Mutu & Tata Kelola** boleh muncul di sidebar, atau semua
   masuk sebagai tab di halaman yang sudah ada?
