# PRD Laporanmu: Menu & Modul Baru SIAKAD

Versi 0.2 · **Direbaseline 2026-12-01** terhadap kode nyata.

> **Perubahan v0.2:** dokumen v0.1 ditulis tanpa audit kode, sehingga banyak modul yang sudah ada tetap tercantum sebagai "kekurangan", dan tiga asumsi teknisnya salah. Versi ini menambahkan tabel status per modul dengan bukti path, mengoreksi asumsi, dan memangkas fase 0 yang isinya sudah selesai. Baca bagian 1a dulu sebelum mengerjakan apa pun.

## 0. Instruksi untuk AI Agent

1. **Baca bagian 1a (status per modul)** sebelum merencanakan. Hanya modul berstatus `BELUM ADA` atau `SEBAGIAN` yang boleh dikerjakan.
2. Verifikasi ulang hanya modul yang akan dikerjakan. Jangan mengaudit seluruh repo setiap kali.
3. Ikuti pola repo yang berlaku (bagian 2). Jangan memperkenalkan library atau pola baru tanpa alasan tertulis.
4. Kerjakan per fase sesuai bagian 8. Jangan lompat fase.
5. Migrasi harus aditif (tabel/kolom baru), dengan RLS. Nomor migrasi wajib dicek ulang: repo ini sudah punya nomor kembar (0073, 0074, 0078, 0079).
6. Hal yang tidak jelas dicatat di bagian 9, bukan ditebak.
7. Setelah selesai, perbarui tabel status di bagian 1a.

## 1. Latar Belakang

Laporanmu adalah sistem informasi akademik dan kesantrian untuk pesantren (dipakai di MBS Tanggul). Sidebar berisi 31 menu dalam 7 grup: Ringkasan, Kesantrian, Akademik, Kegiatan Santri, Keuangan & Aset, Master Data, Sistem.

Kekurangan yang **terverifikasi masih ada** (lihat bagian 1a untuk bukti):

- Belum ada modul kunjungan/penjemputan wali.
- Belum ada sinyal "santri perlu perhatian" per santri (hanya agregat tindakan).
- Persuratan baru sebatas surat BK, belum surat masuk/keluar umum.
- Kepegawaian baru sebatas presensi; cuti dan dokumen belum ada.
- Sidebar belum punya favorit dan badge angka.

## 1a. Status Modul (hasil audit 2026-12-01)

Legenda: **ADA** = sudah berfungsi · **SEBAGIAN** = inti ada, spesifikasi PRD belum lengkap · **BELUM** = belum ada.

| Modul PRD | Status | Bukti / catatan |
|---|---|---|
| **Struktur Organisasi & Jabatan** (dari audit kompetitor, bukan PRD) | **ADA (2026-12-04)** | `staff_positions` + `position_assignments` (0093), `/organization?tab=structure\|assignments`, RPC `resolve_signer`. Dipakai "Ambil dari struktur" di editor identitas rapor. |
| 6.1 Sidebar — filter izin | ADA | `filterNavItems(can)` di `src/shared/constants/navItems.tsx` |
| 6.1 Sidebar — konfigurasi terpusat | ADA | `NAV_GROUPS` satu sumber untuk Sidebar, BottomNav, dan pencarian Topbar |
| 6.1 Sidebar — collapse + persist | ADA | `GROUPS_KEY` localStorage di `src/layouts/Sidebar.tsx`; grup aktif terbuka otomatis |
| 6.1 Sidebar — **favorit (pin)** | **ADA (2026-12-01)** | `menu_favorites` (0085) + `useMenuFavorites`; bintang pin per item, blok Favorit di atas |
| 6.1 Sidebar — **badge angka** | **ADA (2026-12-01)** | RPC `nav_badges()` (0085) + `NavItem.badge`; dipakai di Izin Keluar & PPDB |
| 6.1 Sidebar — grup SDM & Komunikasi | BELUM | **sengaja ditunda**, lihat bagian 7 |
| 6.2 Audit Log — tabel & halaman | ADA | `audit_logs`; `/admin?tab=audit` (filter, ekspor CSV, diff JSON, forensik `user_agent`, preset tanggal) |
| 6.2 — aktor dicatat server-side | ADA | trigger `set_audit_actor` (migrasi 0066) menimpa `user_id`/`actor_name`/`actor_role` |
| 6.2 — append-only | SEBAGIAN | RLS tanpa policy update/delete; belum ada kolom penanda `sensitive` |
| 6.2 — retensi | SEBAGIAN | task `rotate_logs` (batas hari manual); belum ada kebijakan default |
| 6.2 — login gagal berulang ke audit | BELUM | `guardian_login_attempts` & `portal_login_attempts` mencatat, tetapi tidak menulis `audit_logs` |
| 6.3 Peran & Akses | ADA | `RolesPage` matriks peran × izin, izin `admin:roles`, `resetRoleToDefault` |
| 6.3 — cegah naikkan izin sendiri | ADA | `guard_profile_role` (0066): menolak ubah role sendiri dan set `developer` |
| 7.1 Peringatan Dini Santri | **ADA (baru, 2026-12-01)** | RPC `student_warnings()` (0084) + `/warnings`; ambang di `app_settings` key `warning.thresholds`. Sisa: ambang belum bisa diedit dari UI |
| **Formulir & Kartu** (audit kompetitor) | **ADA (2026-12-04)** | `/forms`: `attendance` (daftar hadir kosong, A4/F4, kolom tanda tangan) + `cards` (kartu ujian per santri, label nama 2x4/2x5/3x6). Generator murni `features/print/documents.ts`, dites 14 kasus. Cetak memakai `printCards` rapor. |
| 7.2 Kunjungan & Penjemputan | BELUM | tidak ada tabel `visits` / `pickups` |
| 7.3 Tahfidz — catatan setoran | ADA | `tahfidz_records`, tab Setoran Halaqah, riwayat Wafa (`wafa_progress`, 0077), sinkron ke rapor |
| 7.3 — target juz per periode | BELUM | `tahfidz_targets` tidak ada |
| **Persuratan (satu arsip surat + penomoran)** (audit kompetitor) | **ADA (2026-12-04)** | `0094_office_letters.sql`: `official_letters` diperluas, `numbering_rules`, `letter_sequences`, RPC `next_letter_number`/`peek_letter_number`/`issue_official_letter`. Halaman `/office`. Tab Surat Resmi BK memakai komponen sama (`fixedGroup="bk"`). |
| 7.4 Persuratan — surat BK + QR | ADA | `official_letters` (nomor unik, `verify_token`, 3 tipe), halaman `/verify` |
| 7.4 — surat umum, aturan nomor | **SEBAGIAN (2026-12-04)** | Surat tugas/undangan/keterangan/sertifikat/umum + surat masuk + aturan nomor sudah ada (`/office`). Sisa: `letter_templates` (template tersimpan) dan editor isi surat kaya. |
| 7.5 Kepegawaian — presensi | ADA | `teacher_attendance`, `/attendance?tab=teachers`, `/teachers?tab=workload` |
| 7.5 — cuti/izin, dokumen, penilaian | BELUM | — |
| Kurikulum CP/TP | ADA | `curriculum_cps`, `curriculum_tps` (0056) |
| Alumni | SEBAGIAN | Alumni = `students.status = 'graduated'` + tab `/students?tab=alumni`. Tracer sudah ada di `/students?tab=tracer` (migrasi 0104) — tanpa tabel alumni terpisah |
| Prestasi & Beasiswa | SEBAGIAN | Prestasi masuk `reports` poin positif; catatan prestasi terstruktur & beasiswa belum ada |

## 2. Asumsi Teknis (sudah dikoreksi)

| Asumsi v0.1 | Koreksi |
|---|---|
| Semua tabel baru wajib `school_id` | **Salah.** Repo memakai `entity_id` (multi-entity, migrasi 0052) + helper RLS `current_entity_id()`. Tidak ada kolom `school_id` di skema. |
| Ada `databaseService.ts` | **Salah.** Pola per-fitur: `src/features/<domain>/api.ts` (akses Supabase) + `hooks.ts` (TanStack Query). |
| Frontend React/**Next.js** | **Salah.** React 19 + Vite + Ant Design v6. |
| Izin contoh `admin:settings` | Benar. Registry: `src/shared/rbac/permissions.ts` (`MODULE_REGISTRY`, `DEFAULT_ROLES`). |
| `useRbac().can(perm)` | Benar. |
| `PageHeader`, `ShellItem`, `ShellStagger`, `useUrlTab` | Benar, semuanya ada di `src/shared/`. |
| School/entity switcher di header | Ada (`EntitySwitcher`), digate flag `system.multi_entity`. |
| Tahun ajaran aktif di sidebar | Benar, dibaca dari `academic_years.is_active`. |
| WA otomatis di Pengaturan > Notifikasi | Benar, `/school?tab=notifications` (`wa_settings`, RPC `update_wa_settings`). |

Aturan turunan yang **wajib** dipatuhi:

- Tabel baru: `entity_id uuid` + RLS memakai `current_entity_id()`.
- Format izin: `<modul>:read|create|update|delete` (bukan `:write`).
- **Ant Design v6:** `Alert` memakai `title` (bukan `message`), `Space`/`Flex` memakai `orientation` (bukan `direction`), `Divider` memakai `titlePlacement` (bukan `orientation`), `Modal` memakai `mask.closable`, `List` sudah deprecated → `Listy`/`Table`. Banyak kode lama belum mengikuti; jangan menambah pelanggaran baru.
- `audit_logs` memakai `table_name`, `old_data`, `new_data`, `source` — **bukan** `module`, `before`, `after`. Tidak ada kolom `sensitive` (lihat 6.2).
- Nama file/folder/route/permission English; copy UI Indonesia (`docs/GLOSSARY.md`).

## 3. Tujuan & Non-Tujuan

**Tujuan (sisa pekerjaan)**

- Menutup celah fungsional yang benar-benar kosong: kunjungan/penjemputan, sinyal per santri, perluasan persuratan, cuti kepegawaian.
- Menambah kontrol operasional: favorit + badge sidebar, penanda sensitif pada audit.
- Menjaga sidebar tetap ringkas meski modul bertambah.

**Non-tujuan**

- Aplikasi mobile native.
- Payroll penuh dengan perhitungan pajak.
- Mengganti keuangan SPP/Tabungan yang sudah ada.
- Rewrite arsitektur.
- Migrasi struktur `audit_logs` ke `module`/`before`/`after`: kosmetik, biaya tinggi, nol manfaat fungsional. Dokumen yang menyesuaikan struktur nyata.

## 4. Prinsip Desain

Sama seperti v0.1, ditambah satu: **jangan membangun ulang yang sudah ada.** Cek bagian 1a lebih dulu.

## 5. Fase & Prioritas (direvisi)

Fase 0 v0.1 (restruktur sidebar, audit log, peran & akses) sudah selesai. Diganti:

| Fase | Isi | Alasan |
|---|---|---|
| A | Peringatan Dini Santri | Fondasi agregasi `/tasks` sudah ada; dampak tertinggi |
| B | Kunjungan & Penjemputan | Satu-satunya modul operasional yang benar-benar kosong |
| C | Favorit + badge sidebar | Kecil, dampak harian, menahan pertumbuhan sidebar |
| D | Kepegawaian lanjutan: cuti/izin + dokumen | Melengkapi presensi yang sudah ada |
| E | Persuratan lanjutan: surat umum, template, aturan nomor | Melengkapi surat BK |
| F | `tahfidz_targets` | Nilai tambah rapor |
| G | Komunikasi, Koperasi, Sarpras, Layanan Harian, Prestasi & Beasiswa, Tracer Alumni | Spesifikasi ditulis saat fase dimulai |

**Selesai:** Fase E (Persuratan lanjutan — `/office`, migrasi 0094) dan **Tracer Alumni** (Fase 3 kompetitor — tab `/students?tab=tracer`, migrasi 0104: `alumni_profiles`, `tracer_campaigns`, `tracer_responses`, RPC `tracer_start`/`tracer_submit`/`tracer_summary`). Sisa Fase G belum dimulai.

## 6. Fase A–C (spesifikasi)

### 6.2 Audit Log — sisa pekerjaan (bukan modul baru)

Yang **sudah** ada: tabel, halaman, filter, ekspor, diff, aktor server-side, `rotate_logs`.

Sisa yang layak dikerjakan:

- Tambah kolom `sensitive boolean not null default false` pada `audit_logs`, diisi oleh trigger berdasarkan `table_name` (mis. `profile_pins`, `wa_settings`). Nilai sensitif tetap tidak disimpan — hanya penandanya.
- Kebijakan retensi default di `app_settings` (mis. `audit.retention_days`) agar `rotate_logs` tidak bergantung pilihan manual.
- Catat login gagal berulang ke `audit_logs` dengan `source = 'SECURITY'` (saat ini terpisah di tabel percobaan login).

Izin `audit:read` di PRD v0.1 **tidak dipakai**; repo memakai `admin:audit` (sudah terdaftar).

### 6.3 Peran & Akses — sudah ada

Catatan penting untuk agent: izin **tidak** sepenuhnya data. `MODULE_REGISTRY` di kode adalah sumber daftar modul dan aksi; tabel `roles`/`role_permissions` hanya menyimpan override. Menambah modul berarti menambah entri registry lalu deploy — bukan operasi CRUD murni dari UI.

### 7.1 Peringatan Dini Santri (Fase A)

**Tujuan:** satu daftar "santri perlu perhatian" dari data yang sudah ada.

- **Fondasi yang dipakai ulang:** pola RPC agregat `dashboard_ops()` (0069) dan `task_center()` (0082), keduanya `security definer` + guard `is_staff()`.
- **Sumber data:** absensi (`student_attendance.days`), poin (`reports.points` + `students.total_points`), nilai (`assessment_scores` / `grades`), kesehatan (`health_records`), izin keluar (`leave_permits` `overdue`).
- **Ambang:** disimpan di `app_settings` (key `warning.thresholds`), bukan di kode.
- **Tampilan:** RPC `student_risk()` mengembalikan santri + daftar alasan terpicu; halaman `/tasks` mendapat tab/section, atau route `/warnings` bila daftarnya panjang. Jangan menduplikasi kartu Dashboard.
- **Izin:** modul baru di `MODULE_REGISTRY` (mis. `warning:read`). Data kesehatan hanya tampil sebagai penanda umum bagi peran tanpa `health:read`.
- **Penerimaan:** setiap santri menampilkan minimal satu alasan yang bisa ditelusuri ke baris sumbernya.

### 7.2 Kunjungan & Penjemputan (Fase B)

- **Data baru:** `visits` (student_id, entity_id, visitor_name, relation, planned_at, status, officer_id, note), `pickups` (leave_permit_id, student_id, picker_name, picker_relation, picker_id_number, proof_url, out_at, back_at, validated_by).
- **Alur:** ajukan/catat → setujui → kode atau QR → petugas gerbang validasi → waktu keluar/kembali tercatat.
- **Integrasi wajib:** `leave_permits` (sudah punya status `issued|departed|returned|overdue|cancelled` dan `gate_log_id`) dan `gate_logs`. Jangan membuat alur gerbang kedua.
- **Notifikasi:** lewat layanan WA yang ada (`shared/api/wa.ts`), bukan integrasi baru.
- **Izin:** `visit:read|create|update|delete`, `visit:approve`, `gate:validate` (aksi baru pada modul `gate`).
- **Penerimaan:** penjemput tak terdaftar tidak bisa divalidasi; semua validasi tercatat di `audit_logs`.

### 7.3 Tahfidz — tinggal target

Yang ada: `tahfidz_records` (setoran/murojaah, surah, ayat, kualitas), Wafa di `wafa_progress`, integrasi rapor.

Sisa: `tahfidz_targets` (student_id atau class_id, academic_year_id, target_juz, periode) + progres terhadap target. Jangan membuat menu baru; jadikan tab di Halaqah.

### 7.4 Persuratan lanjutan (Fase E)

Yang ada: `official_letters` untuk 3 tipe BK, nomor unik, `verify_token`, `/verify`.

Sisa: surat masuk/keluar umum, `letter_templates`, `numbering_rules` (format `{no}/{unit}/{romawi-bulan}/{tahun}`), pencarian arsip. Wajib kompatibel dengan `verify_token` dan QR yang sudah dicetak.

> **Diperbarui 2026-12-04:** surat umum, surat masuk, dan `numbering_rules` sudah dikerjakan di `0094_office_letters.sql` + `/office`. Sisa fase ini tinggal `letter_templates` tersimpan dan editor isi surat kaya.

**Risiko yang harus diuji:** nomor unik saat dua pengguna membuat surat bersamaan (uji konkurensi).

> **Status risiko 2026-12-04:** sudah ditutup di desain. `next_letter_number()` memakai satu `insert ... on conflict do update ... returning`, jadi dua pemanggilan paralel mendapat urutan berbeda. Nomor dibuat dan baris di-insert dalam transaksi yang sama (`issue_official_letter`). Uji beban paralel tetap perlu dijalankan setelah migrasi.

### 7.5 Kepegawaian lanjutan (Fase D)

Yang ada: `teachers` (dengan `status`, `nbm`, `nik`, `nip`, `nuptk`, `employment_status`), `teacher_attendance`.

Sisa MVP: `staff_leaves` (cuti/izin + persetujuan), `staff_documents` (SK, kontrak; berkas di Storage). Penilaian kinerja dan payroll tetap di luar lingkup.

**Aturan:** jangan menduplikasi data guru. Tabel baru merujuk `teachers.id`.

## 8. Bagian 8 v0.1 (ringkasan fase 2–3)

Dipertahankan, dengan koreksi status:

| Modul | Status | Lingkup sisa |
|---|---|---|
| Komunikasi | BELUM | Pesan wali–guru, balasan notifikasi, survei. Pengumuman **tidak** perlu dipindah — sudah ada di grup Sistem |
| Koperasi (SenyumMu) | BELUM | Tautan/ringkasan saldo dompet RFID |
| Kurikulum & Perangkat Ajar | SEBAGIAN | CP/TP sudah ada; silabus, modul ajar, supervisi belum |
| Ujian | SEBAGIAN | CBT lengkap; ujian lisan sudah ada di rapor pondok; jadwal ruang/pengawas belum |
| Sarpras & Pemeliharaan | BELUM | Tiket kerusakan, peminjaman aset |
| Layanan Harian | BELUM | Makan, laundry, piket |
| Prestasi & Beasiswa | SEBAGIAN | Poin prestasi ada; catatan prestasi terstruktur & penerima bantuan belum |
| Alumni | SEBAGIAN | Daftar ada (status `graduated`); tracer study belum |
| Bantuan & Panduan | SEBAGIAN | Asisten AI (`aiKnowledge.ts`, 50 entri) + `docs/GLOSSARY.md`; halaman panduan per peran belum |

## 9. Jawaban Pertanyaan Terbuka (dari kode, 2026-12-01)

1. **Halaqah sudah mencakup tahfidz?** Ya: `tahfidz_records` + tab Setoran + Wafa. Kurangnya hanya target juz.
2. **Guru dan staf non-guru satu tabel?** `teachers` sudah dipakai untuk musyrif dan tenaga kependidikan (`employment_status`, `nbm`). Satu tabel masih memadai; risiko: field khusus (shift, unit kerja) akan menumpuk sebagai kolom nullable.
3. **Wali punya akun?** Belum. Yang ada portal tanpa akun: `/check` (kode registrasi + PIN) dan `/portal` (sesi token 12 jam). Komunikasi dua arah belum ada.
4. **Format nomor surat?** Hanya `official_letters.letter_no` (teks unik, bebas). Belum ada aturan per unit. Harus diputuskan pemilik produk sebelum Fase E.
5. **Peran saat ini?** `developer`, `admin`, `manager`, `teacher`, `pending`. Default izin di `DEFAULT_ROLES` (`permissions.ts`). `pending` tidak mendapat izin apa pun.
6. **Retensi audit & kepegawaian?** Belum ada kebijakan. `rotate_logs` memakai batas hari yang dipilih manual. Perlu keputusan yayasan.

## 10. Persyaratan Lintas Modul

Sama seperti v0.1, dengan penyesuaian:

- **RLS** di setiap tabel baru, memakai `entity_id` + `current_entity_id()`.
- **Audit** untuk aksi sensitif; nilai PIN/token tidak pernah masuk `old_data`/`new_data` (`auditLogger` sudah memaskir lewat `SENSITIVE_KEYS`).
- **Paginasi server-side** untuk daftar besar.
- **Migrasi**: satu file per modul, aditif. Cek nomor kembar lebih dulu (`ls supabase/migrations`).
- **Ant Design v6**: ikuti prop baru, jangan menyalin pola lama.
- **Uji**: minimal unit test untuk logika murni (aturan ambang, penomoran) dan verifikasi RLS.

## 11. Definisi Selesai (per modul)

- Halaman dan alur utama berfungsi sesuai kriteria penerimaan.
- Izin terdaftar di `MODULE_REGISTRY`; RLS terverifikasi dengan akun beda peran.
- Aksi sensitif muncul di Jejak Audit.
- Menu muncul lewat `navItems.tsx` dengan izin yang benar.
- **Tabel status di bagian 1a diperbarui** dari `BELUM`/`SEBAGIAN` menjadi `ADA`.
- Catatan singkat ditambahkan ke `MEMORY.md`.
