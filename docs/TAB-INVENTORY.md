# Inventaris Tab & Sub-tab

Daftar semua page yang memakai tab/sub-tab di aplikasi, diperbarui 16 Desember 2026
setelah perapian tata letak (`docs/UI-PATTERN.md §1b`).

Singkatan:
- **Level 1** = tab domain (`TabBar` underline).
- **Level 2** = sub-tab pill di dalam grup (`TabBar` pill), hanya bila grup punya 2+ sub.
- Key `?tab=` tetap memakai key sub, bukan key grup.
- `(flag)` / `(perm)` = hanya tampil bila flag modul/permission aktif.

Semua navigasi tab halaman memakai `TabBar` dan urutan `PageHeader` -> tab ->
pill -> info/statistik/filter/konten. Pengecualian yang tidak diubah: tab di
dalam Drawer, view switch `/report-cards`, serta tab lokal di dalam konten
(`/check` publik, tab jenis penilaian `/grades/:id`, view Grid/Harian/Rekap
`/attendance`, dan tab internal Mesin Presensi).

---

## 1. Ringkasan

| Menu (grup sidebar) | Route | Halaman | Level 1 | Level 2 | Pola |
|---|---|---|---|---|---|
| Ringkasan | `/reports` | Laporan | 3 tab | — | TabBar |
| Kesantrian | `/students` | Santri | 2 grup | 7 tab | TabBar 2 tingkat |
| Kesantrian | `/admissions` | PPDB | 2 tab | — | TabBar |
| Kesantrian | `/dorms` | Asrama | 5 tab | — | TabBar |
| Kehadiran | `/attendance` | Absensi | 2 grup | 5 tab + sub | TabBar 2 tingkat |
| Kehadiran | `/leave-permit` | Izin Keluar | 2 tab | — | TabBar |
| Pembinaan | `/discipline` | Poin & Disiplin | 3 tab | — | TabBar |
| Pembinaan | `/counseling` | Bimbingan Konseling | 2 tab | — | TabBar |
| Pembinaan | `/health` | Kesehatan | 3 tab | — | TabBar |
| Pembinaan | `/halaqah` | Halaqah | 2 grup | 6 tab | TabBar 2 tingkat |
| Pembinaan | `/worship` | Ibadah | 5 tab | sub di 7 KAIH | TabBar |
| Pembinaan | `/extracurricular` | Ekstrakurikuler | 2 tab | — | TabBar |
| Akademik | `/schedules` | Jadwal Pelajaran | 4 tab | — | TabBar |
| Akademik | `/curriculum` | Kurikulum | 4 tab | — | TabBar |
| Akademik | `/grades` | Nilai & Leger | 2 tab | — | TabBar |
| Akademik | `/grades/:classSubjectId` | Input Nilai | 4 tab konten | — | `Tabs` lokal |
| Akademik | `/instruments` | Evaluasi & Asesmen | 2 tab | — | TabBar |
| Akademik | `/cbt` | CBT | 4 tab | — | TabBar |
| Akademik | `/report-cards` | Rapor | 3 view | — | tombol header |
| Akademik | `/documents` | Dokumen Akademik | 3 grup | 9 tab | TabBar 2 tingkat |
| Akademik | `/forms` | Formulir & Kartu | 2 tab | — | TabBar |
| Keuangan & Aset | `/finance` | Keuangan | 3 grup | 7 tab | TabBar 2 tingkat |
| Keuangan & Aset | `/savings` | Tabungan | 2 tab | — | TabBar |
| Keuangan & Aset | `/inventory` | Inventaris | 3 grup | 6 tab | TabBar 2 tingkat |
| Keuangan & Aset | `/library` | Perpustakaan | 4 tab | — | TabBar |
| Data Induk | `/employees` | Pegawai | 3 grup | 7 tab | TabBar 2 tingkat |
| Data Induk | `/classes` | Kelas | 2-3 tab | — | TabBar |
| Data Induk | `/subjects` | Mata Pelajaran | 2 tab | — | TabBar |
| Data Induk | `/academic-years` | Tahun Akademik | 4 tab | — | TabBar |
| Data Induk | `/organization` | Organisasi | 3 tab | — | TabBar |
| Administrasi | `/office` | Persuratan | 2 tab | — | TabBar |
| Administrasi | `/school` | Pengaturan | 1-2 tab | — | TabBar |
| Administrasi | `/admin` | Panel Admin | 5 grup | 13 tab | TabBar 2 tingkat |
| Akun | `/account` | Akun Saya | 2 tab | — | TabBar |
| Publik | `/check` | Cek Wali Santri | 5-7 tab | — | `Tabs` dalam Card |

Halaman tanpa tab: Dashboard (`/dashboard`), Tugas (`/tasks`), Peringatan Dini
(`/warnings`), Gerbang (`/gate`), Pengumuman (`/announcements`), Helpdesk
(`/helpdesk`), serta halaman publik lain (`/`, `/verify`, `/quran`, `/portal`,
`/exam`, `/survey`, `/tracer`).

---

## 2. Rincian per halaman

### `/students` — Santri
Default: `active`. URL: `?tab=<key>`.

| Grup (level 1) | Sub-tab (level 2) | Key |
|---|---|---|
| **Data** | Santri Aktif | `active` |
| Data | Rekap Prestasi | `achievement` |
| Data | Beasiswa | `scholarship` |
| Data | Hub Wali | `guardian` |
| **Riwayat** | Arsip | `archive` |
| Riwayat | Alumni | `alumni` |
| Riwayat | Tracer | `tracer` |

Subtitle Rekap Prestasi: "Lomba dan penghargaan lintas santri".
Legacy: `aktif→active`, `arsip→archive`, `wali→guardian`, `prestasi→achievement`.

### `/admissions` — PPDB
| Tab | Key |
|---|---|
| Kotak Masuk | `inbox` (default) |
| Arsip | `archive` |

Statistik Baru/Diterima/Ditolak berada di bawah tab bar.

### `/dorms` — Asrama
State tab disimpan di URL lewat `DORM_CODEC` (`?tab=`).

| Tab | Key |
|---|---|
| Kamar | `rooms` (default) |
| Penempatan Santri | `penempatan` |
| Inspeksi Kamar | `inspeksi` |
| Piket | `piket` |
| Riwayat | `riwayat` |

### `/attendance` — Absensi
Default: `students` (default ditulis ke URL, `writeDefault`).
Legacy: `teachers→employees`.

| Grup (level 1) | Sub-tab (level 2) | Key |
|---|---|---|
| **Kehadiran** | Santri | `students` |
| Kehadiran | Mapel | `subjects` |
| Kehadiran | Pegawai | `employees` |
| **Perangkat** | Mesin | `machines` |
| Perangkat | Pengaturan | `settings` |

Sub-tab bersarang:
- **Mesin** (`/attendance?tab=machines`): `logs` Log Scan Realtime,
  `machines` Master Mesin (`Tabs` lokal).
- **Pengaturan** (`/attendance?tab=settings`, param `?section=`): `mode` Mode
  Presensi (default), `qr-points` Titik Lokasi QR, `shifts` Shift Presensi,
  `monitoring` Monitoring, `face` Biometrik (flag `module.face_recognition`
  + role admin/developer).

### `/leave-permit` — Izin Keluar
| Tab | Key |
|---|---|
| Daftar Izin | `permits` (default) |
| Rekap per Kelas | `recap` |

### `/discipline` — Poin & Disiplin
3 tab datar. Default: `notes`. Legacy: `catatan→notes`, `aturan→rules`,
`skorsing→suspension`.

| Tab | Key |
|---|---|
| Catatan | `notes` |
| Skorsing | `suspension` |
| Aturan | `rules` |

### `/counseling` — Bimbingan Konseling
| Tab | Key |
|---|---|
| Sesi | `sesi` (default) |
| Surat Resmi | `surat-resmi` (tampilan tersaring `fixedGroup="bk"`) |

### `/health` — Kesehatan
3 tab datar. Default: `rekam`. Subtitle menyesuaikan tab aktif.

| Tab | Key |
|---|---|
| Rekam Medis | `rekam` |
| Observasi | `observasi` |
| Stok Obat | `stok` |

### `/halaqah` — Halaqah
Default: `attendance`. Legacy: `presensi→attendance`. Sub `setoran` hanya ada
bila flag `module.tahfidz` + permission `tahfidz:read`.

| Grup (level 1) | Sub-tab (level 2) | Key |
|---|---|---|
| **Kegiatan** | Absensi | `attendance` |
| Kegiatan | Setoran | `setoran` |
| Kegiatan | Kelompok | `kelompok` |
| **Penilaian** | Sumatif | `penilaian` |
| Penilaian | Prestasi | `prestasi` |
| Penilaian | Capaian Juz | `targets` |

### `/worship` — Ibadah
5 tab datar. Key kategori mengikuti `WORSHIP_CATEGORY_ORDER`. Tab `mutabaah`
bersyarat (`kaihEnabled`).

| Tab | Key | Sub-tab internal |
|---|---|---|
| Wudhu | `wudhu` (default) | — |
| Sholat | `sholat` | — |
| Hafalan Hadis | `hafalan_hadist` | — |
| Hafalan Doa | `hafalan_doa` | — |
| 7 KAIH | `mutabaah` | `rekap` Rekap · `input` Input Harian · `master` Master |

Sub-tab 7 KAIH memakai `TabBar` pill dan param `?sub=`.

### `/extracurricular` — Ekstrakurikuler
Default: `activity`. Legacy: `kegiatan→activity`, `presensi→attendance`.

| Tab | Key |
|---|---|
| Kegiatan | `activity` |
| Absensi | `attendance` |

### `/schedules` — Jadwal Pelajaran
Menu dan header halaman memakai "Jadwal Pelajaran". Default: `smp`. Legacy
param `?tab=calendar` dialihkan ke `/academic-years?tab=calendar`.

| Tab | Key |
|---|---|
| Jadwal KBM SMP | `smp` |
| Jadwal KBM SMA | `sma` |
| Riwayat Substitusi | `substitutions` |
| Ruang | `rooms` |

### `/curriculum` — Kurikulum
| Tab | Key |
|---|---|
| Dokumen Kurikulum | `docs` (default) |
| Supervisi | `supervisions` |
| Materi Ajar | `materials` |
| Pengumpulan | `submissions` |

### `/grades` — Nilai & Leger
Default: `scores`. Legacy: `nilai→scores`, `leger→ledger`.

| Tab | Key |
|---|---|
| Nilai Kelas | `scores` |
| Leger | `ledger` |

Tombol "Leger Nilai" di header dihapus karena navigasi Leger sudah lewat tab.

### `/grades/:classSubjectId` — Input Nilai
Tab lokal di dalam Card per jenis penilaian (`ASSESSMENT_TYPES`), label memuat
jumlah ulangan: `Formatif (N)`, `Sumatif (N)`, `PTS (N)`, `PAS (N)`
(exempt dari aturan navigasi halaman).

| Tab | Key |
|---|---|
| Formatif | `formatif` (default) |
| Sumatif | `sumatif` |
| PTS | `pts` |
| PAS | `pas` |

### `/instruments` — Evaluasi & Asesmen
| Tab | Key |
|---|---|
| Kelola Angket | `manage` (default) |
| Hasil | `results` |

### `/cbt` — CBT
Urutan tampil: Bank Soal, Jadwal Ujian, Sesi Ujian, Hasil. Default: `bank`.
Legacy: `ujian→exams`.

| Tab | Key |
|---|---|
| Bank Soal | `bank` (default) |
| Jadwal Ujian | `schedule` |
| Sesi Ujian | `exams` |
| Hasil | `results` |

### `/report-cards` — Rapor
Bukan tab bar; view dipilih lewat tombol di header, state di `?tab=` (tidak
diubah). Legacy: `raport→report-cards`, `arsip→archive`, `section=template`.

| View | Key |
|---|---|
| Rapor | `report-cards` (default) |
| Arsip Rapor | `archive` |
| Desain Rapor | `template` |

### `/documents` — Dokumen Akademik
Default: `report-card` (sub pertama). Key `?tab=` memakai key sub.

| Grup (level 1) | Sub-tab (level 2) | Key |
|---|---|---|
| **Nilai** | Cetak Rapor | `report-card` |
| Nilai | KHS | `khs` |
| Nilai | Transkrip | `transcript` |
| **Buku & Yudisium** | Buku Induk | `register` |
| Buku & Yudisium | Yudisium | `clearance` |
| **Kokurikuler** | Profil Lulusan | `dimensions` |
| Kokurikuler | Kegiatan | `activities` |
| Kokurikuler | Nilai Kokurikuler | `cocurricular` |
| Kokurikuler | Pengaturan Nilai | `assessment-settings` |

### `/forms` — Formulir & Kartu
| Tab | Key |
|---|---|
| Daftar Hadir | `attendance` (default) |
| Kartu & Label | `cards` |

### `/finance` — Keuangan
Judul halaman "Keuangan". Default: `obligations`. Legacy `?tab=arrears`
dialihkan ke `obligations` + filter tunggakan.

| Grup (level 1) | Sub-tab (level 2) | Key |
|---|---|---|
| **Tagihan** | Kewajiban | `obligations` |
| Tagihan | Pembayaran | `payments` |
| **Kas & Anggaran** | Kas | `cash` |
| Kas & Anggaran | Pengeluaran | `expenses` |
| Kas & Anggaran | RKAS | `rkas` |
| **Unit & Sosial** | Koperasi | `coop` |
| Unit & Sosial | ZIS | `zis` |

### `/savings` — Tabungan
| Tab | Key |
|---|---|
| Rekening | `accounts` (default) |
| Transaksi | `transactions` |

### `/inventory` — Inventaris
Default: `items`.

| Grup (level 1) | Sub-tab (level 2) | Key |
|---|---|---|
| **Aset** | Barang | `items` |
| Aset | Riwayat Mutasi | `movements` |
| **Layanan** | Peminjaman Aset | `asset-loans` |
| Layanan | Pengadaan | `procurement` |
| **Pemeliharaan** | Tiket Kerusakan | `tickets` |
| Pemeliharaan | Perawatan | `maintenance` |

### `/library` — Perpustakaan
TabBar di bawah PageHeader; statistik lalu Card konten.

| Tab | Key |
|---|---|
| Buku | `books` (default) |
| Peminjaman | `loans` |
| Denda | `fines` |
| Reservasi | `reservations` |

### `/employees` — Pegawai
Default: `data`.

| Grup (level 1) | Sub-tab (level 2) | Key |
|---|---|---|
| **Data & Penugasan** | Data Pegawai | `data` |
| Data & Penugasan | Wali Kelas | `homeroom` |
| Data & Penugasan | Beban Mengajar | `workload` |
| Data & Penugasan | Cuti & Izin | `leaves` |
| Data & Penugasan | Dokumen & Kontrak | `documents` |
| **Arsip** | Arsip | `archive` |
| **Penggajian** | Penggajian | `payroll` |

### `/classes` — Kelas
Default: `active`.

| Tab | Key | Catatan |
|---|---|---|
| Kelas Aktif | `active` | |
| Arsip | `archive` | |
| Program Khusus | `programs` | hanya bila flag `module.icp` |

### `/subjects` — Mata Pelajaran
| Tab | Key |
|---|---|
| Data Mapel | `data` (default) |
| CP/TP | `curriculum` |

### `/academic-years` — Tahun Akademik
Default: `years`. Legacy: `?tab=rooms` dialihkan ke `/schedules?tab=rooms`.

| Tab | Key |
|---|---|
| Tahun & Semester | `years` |
| Slot Jam | `slots` |
| Kalender Akademik | `calendar` |
| Transisi Semester | `transition` |

### `/organization` — Organisasi
| Tab | Key |
|---|---|
| Struktur | `structure` (default) |
| Penugasan | `assignments` |
| Penanda Tangan | `signers` |

### `/office` — Persuratan
| Tab | Key |
|---|---|
| Arsip Surat | `letters` (default) |
| Penomoran | `numbering` |

### `/school` — Pengaturan
Default: `notifications` bila boleh, selain itu `pin`. Legacy: `profile→notifications`.
Tab bar hanya tampil bila ada 2 tab; non-admin langsung melihat konten PIN Kas.

| Tab | Key | Catatan |
|---|---|---|
| Notifikasi | `notifications` | hanya perm `admin:settings` |
| PIN Kas | `pin` | |

### `/admin` — Panel Admin
5 grup, 13 sub-tab. Default: grup `overview` / sub `overview`. Tiap sub punya
`perm` sendiri; `integrations` juga butuh flag `system.api`.

| Grup (level 1) | Sub-tab (level 2) | Key | Guard |
|---|---|---|---|
| **Ringkasan** | Ringkasan | `overview` | `admin:access` |
| **Pengguna & Akses** | Pengguna | `users` | `admin:users` |
| Pengguna & Akses | Peran & Hak Akses | `roles` | `admin:roles` |
| Pengguna & Akses | Akses Portal | `portal` | `admin:access` |
| **Sistem & Otomasi** | Pengaturan Sistem | `settings` | `admin:settings` |
| Sistem & Otomasi | Otomasi | `automation` | `admin:automation` |
| Sistem & Otomasi | Integrasi | `integrations` | `admin:integrations` + flag `system.api` |
| **Data & Penyimpanan** | Basis Data | `database` | `admin:database` |
| Data & Penyimpanan | Sampah | `trash` | `trash:read` |
| Data & Penyimpanan | Penyimpanan | `storage` | `admin:storage` |
| Data & Penyimpanan | Media | `media` | `media:read` |
| **Audit & AI** | Analisis AI | `insights` | `admin:access` |
| Audit & AI | Jejak Audit | `audit` | `admin:audit` |

### `/account` — Akun Saya
| Tab | Key |
|---|---|
| Profil | `profile` (default) |
| Keamanan | `security` |

### `/check` — Cek Wali Santri (publik)
Tab dinamis di dalam Card (`Tabs` lokal, tidak diubah). `skorsing` hanya bila
ada data skorsing, `tabungan` hanya bila ada rekening. Urutan final mengikuti
`TAB_ORDER`.

| Tab | Key | Catatan |
|---|---|---|
| Perilaku | `perilaku` | default; Segmented internal Semua/Pelanggaran/Prestasi |
| Evaluasi Harian | `report-card` | |
| Rapor Akademik | `rapor_akademik` | |
| Kehadiran | `kehadiran` | |
| Tagihan SPP | `tagihan` | badge error bila ada tunggakan |
| Tabungan | `tabungan` | bersyarat `result.savings !== null` |
| Skorsing | `skorsing` | bersyarat `result.suspensions.length > 0` |

### `/reports` — Laporan
Default: `summary`. Tab bar di atas filter; filter disembunyikan saat tab
Analitik.

| Tab | Key |
|---|---|
| Rekap | `summary` |
| Analitik | `analytics` |
| Ekspor | `export` |

---

## 3. Tab di dalam Drawer / Detail

| Lokasi | Tab | Key |
|---|---|---|
| `classes/components/ClassDrawer` | Santri (badge jumlah) · Mapel & Guru (badge jumlah) | `students`, `subjects` |
| `worship/components/WorshipDrawer` | Kemahiran (x/y) · Riwayat Tahfidz (n) · Riwayat Nilai (n) | `mastery`, `tahfidz`, `scores` |

---

## 4. Status perbaikan

Sudah dikerjakan:

1. `/grades`: `PageHeader` naik ke shell, `TabBar`, aksi pindah ke slot header,
   tombol "Leger Nilai" dihapus, `keys` ditambahkan.
2. `/finance` -> "Keuangan", 3 grup (Tagihan, Kas & Anggaran, Unit & Sosial),
   redirect `?tab=arrears` tetap jalan.
3. `/inventory` -> 3 grup (Aset, Layanan, Pemeliharaan).
4. `/health` -> 3 tab datar, pill hardcoded dihapus, tab di atas statistik/insight.
5. `/discipline` -> 3 tab datar (Catatan, Skorsing, Aturan), `keys` ditambahkan.
6. `/halaqah` -> sub "Penilaian" menjadi "Sumatif".
7. `/cbt` -> urutan Bank Soal, Jadwal Ujian, Sesi Ujian, Hasil; default `bank`;
   `keys` ditambahkan.
8. `/worship` -> 5 tab datar, sub-tab internal 7 KAIH memakai `TabBar` pill.
9. `/documents` -> "Pengaturan Nilai" jadi urutan terakhir di Kokurikuler.
10. `/schedules` -> menu dan header "Jadwal Pelajaran".
11. `/employees` -> "Payroll" menjadi "Penggajian" (label dan meta).
12. `/students` -> subtitle Rekap Prestasi tidak lagi menyebut beasiswa.
13. Semua halaman yang sebelumnya memakai AntD `Tabs` sebagai navigasi halaman
    sudah memakai `TabBar`: `academic-years`, `account`, `admissions`, `classes`,
    `cbt`, `counseling`, `evaluation`, `extracurricular`, `finance`, `forms`,
    `grades`, `library`, `office`, `organization`, `reports`, `school`,
    `schedules`, `subjects`, `worship`.
14. Istilah modul di RBAC, `yearUsage`, ikon modul, push notification, AI
    knowledge, dan `GLOSSARY.md` disamakan dengan label baru.
