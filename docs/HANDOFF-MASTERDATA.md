# Handoff: Master Data, 7 KAIH, Rekap Prestasi, Pegawai, Presensi

Dokumen ini menutup satu rangkaian pekerjaan (2026-12-05) dan untuk melanjutkannya di
sesi baru. Semua yang ditulis di sini berasal dari kode dan riwayat migrasi yang ada,
bukan dari ingatan. Yang **BELUM TERVERIFIKASI** ditandai eksplisit.

---

## 1. Baca dulu

| File | Isinya |
|---|---|
| `AGENTS.md` | Aturan proyek. Terutama aturan 2 (satu domain = satu route + tab) dan aturan 12 (kontrak arsip). |
| `docs/HANDOFF-SIDEBAR.md` | Sumber tunggal menu, kontrak sidebar, dan daftar menu yang sengaja tidak dibangun. |
| `docs/UI-PATTERN.md` | Pola UI halaman data. **§1a** baru: dua tingkat tab harus beda bentuk (underline vs pill). |
| `docs/ARCHIVE.md` | Kontrak per tahun ajaran untuk tabel berperiode. |
| `MEMORY.md` | Entri 2026-12-05: 7 KAIH, rekap prestasi, pegawai, presensi QR, biometrik, bug KAIH, header tabel. |

---

## 2. Status migrasi

Semua sudah **dijalankan** di database (dikonfirmasi pemilik produk).

| Migrasi | Isi |
|---|---|
| `0108_kaih.sql` | `mutabaah_habits` (master nasional 7 kebiasaan), `mutabaah_items` (subkegiatan per entity + poin), perluasan `mutabaah_logs` (tahun ajaran, poin, soft delete), RPC `kaih_recap` / `kaih_student_detail` |
| `0109_achievement_recap.sql` | `student_achievements`: `semester`, `achievement_type`, `attachment_url` + backfill |
| `0110_employee_categories.sql` | `employee_categories` + kolom kelengkapan di `teachers` |
| `0111_attendance_settings.sql` | `attendance_settings`, `attendance_qr_points`, `attendance_shifts`, `attendance_events`, RPC `issue_qr_token` / `scan_attendance_qr` / `attendance_monitor` |
| `0112_face_guardrails.sql` | `biometric_consents`, `face_templates`, `face_audit` |
| `0113_icp.sql` | `programs` + `classes.program_id`, flag `module.icp` mati default |
| `0114_qr_secret_hardening.sql` | Secret token QR pindah ke `attendance_qr_secret` (tanpa policy baca), secret dirotasi |
| `0115_biometric_crypto_retention.sql` | Enkripsi embedding (`pgp_sym_encrypt`), `biometric_retention`, RPC enroll/read/delete/revoke/purge |
| `0116_biometric_write_lockdown.sql` | Cabut INSERT/UPDATE/DELETE tabel biometrik dari `authenticated`; SELECT `face_templates` per kolom; RPC `record_biometric_consent` |
| `0117_scan_writes_attendance.sql` | `sync_attendance_day` (hanya sel kosong), `sync_attendance_events`, `scan_attendance_qr` versi baru |

**Aturan penting:** jangan jalankan ulang `0111` setelah `0114` — `0111` menulis secret QR
kembali ke `app_settings` yang terbaca semua staf. Urutan aman: `0111` lalu `0114`.

Nomor migrasi bebas berikutnya: **`0118`**.

---

## 3. Yang dibangun

### 3.1 7 KAIH — `/worship?tab=mutabaah`

Sub-tab `?sub=rekap|input|master` (`MutabaahTab.tsx`).

- `mutabaah_habits` global (7 kebiasaan Kemendikdasmen), tidak per entity.
- `mutabaah_items` per entity: label, poin, urutan, aktif.
- Nilai per subkegiatan 0..3 (Tidak/Sebagian/Ya/Penuh). Poin = `points × nilai/3`,
  dihitung sama di klien (`kaihScore`) dan trigger DB (`sync_mutabaah_totals`).
- Rekap mengembalikan **semua** santri aktif termasuk yang belum mengisi (`status: empty`).
- Flag `module.kaih` (default true), terpisah dari `module.spiritual`.

### 3.2 Rekap Prestasi — `/students?tab=prestasi`

Legacy `?tab=prestasi` dipetakan ke `achievement`. Filter tahun/semester/kelas/jenis,
ekspor Excel, modal prestasi dipakai bersama drawer santri
(`students/components/AchievementModal.tsx`, label di `students/achievementMeta.ts`).

### 3.3 Pegawai — `/teachers`

Satu tabel `teachers`, bukan tabel kedua: tabel ini sudah menjadi FK `schedules`,
`classes.homeroom_teacher_id`, dan `extracurriculars.coach_id`. Tab: Data Pegawai,
**Wali Kelas** (baru), Beban Mengajar, Arsip. Label sidebar "Guru" menjadi "Pegawai".

### 3.4 Presensi — `/attendance?tab=settings`

Sub-tab `?section=mode|qr-points|shifts|monitoring|face` memakai `TabBar` **pill**
(level 1 tetap underline) sesuai `UI-PATTERN.md` §1a.

- QR dinamis: token HMAC + TTL, secret di `attendance_qr_secret` (RLS aktif, tanpa policy
  baca; hanya `_attendance_qr_secret()` yang membacanya). Radius divalidasi haversine.
- Tombol "Tampilkan QR" membuka `QrDisplayModal` berisi gambar QR (qrcode.react) yang
  diperbarui otomatis sebelum kedaluwarsa.
- Scan dua langkah: token titik → kartu santri (`QrScanModal`).
- **Kebijakan pemilik produk**: scan menandai **H**; **guru menang** (hanya sel kosong yang
  diisi, apa pun isian guru dipertahankan); akhir pekan tetap dihitung.
- Tombol "Tulis ke Absensi" di Monitoring menyapu event lama per tanggal.

### 3.5 Biometrik — data layer saja, mesin TIDAK dipasang

Sesuai keputusan pemilik produk, pengenalan wajah ditunda. Yang ada hanya kerangka:
consent wali, embedding terenkripsi, audit, retensi.

- Semua tulis/baca lewat RPC `security definer`; hak tabel sudah dicabut (`0116`).
- Kunci enkripsi di `face_template_key` (tanpa policy baca) — **melindungi dari kebocoran
  API/backup, BUKAN dari operator database**. Pemindahan ke Supabase Vault belum dilakukan.
- Flag `module.face_recognition` mati default; tab Biometrik tidak muncul tanpa flag.

---

## 4. Gotcha yang sudah memakan korban

1. **`useTabActions(true, …)` menumpuk tombol.** Panel sub-tab tetap ter-mount (`hidden`),
   jadi argumen pertama wajib `active`, bukan `true`. Pernah membuat tombol tiga sub-tab
   muncul berjajar di header.
2. **Jarak antar portal.** `useTabActions` menyisipkan node lewat portal terpisah; `Space`
   di dalam tiap tab tidak memberi jarak ANTAR portal. `gap` harus dipasang di host
   (`ref={setActionsHost}`).
3. **`classes (name)` ambigu.** `students` punya dua FK ke `classes` (`class_id`,
   `last_class_id`). Embed harus `classes!students_class_id_fkey (name)`, kalau tidak
   PostgREST menolak.
4. **Header tabel sempat putih.** `providers.tsx` menyetel `headerBg: 'transparent'` +
   teks `#94a3b8`, bertentangan dengan `UI-PATTERN.md` §7 (`#f8fafc` / `#475569`). Sudah
   diperbaiki; dampaknya **global** ke semua tabel.
5. **`-webkit-tap-highlight-color`** pada `<button>` polos berbentuk kotak dan mengabaikan
   `border-radius`. Dimatikan di `index.css`, dengan `:focus-visible` sebagai pengganti.
6. **`pg_sym_encrypt` + policy `for all`.** RLS policy saja tidak cukup; hak tabel (GRANT)
   harus ikut diaudit. Lihat `0116`.
7. **Sesi paralel menulis file yang sama.** Selama pengerjaan, `tsc` sempat gagal di
   `report-cards`, `inventory`, `grades` karena sesi lain menulis setengah jalan. Bila
   `tsc` gagal di file yang tidak Anda sentuh, cek `git status` sebelum "memperbaiki".

---

## 5. BELUM TERVERIFIKASI

Semua klaim di atas berbasis `tsc`, eslint, dan unit test — **bukan aplikasi yang
dijalankan**. `agent-browser` diblokir Device Guard di mesin ini dan tidak ada kredensial.

Yang belum pernah dicoba di browser:

- Alur dua langkah scan QR (tampilkan QR → pindai titik → pindai kartu).
- Penolakan token kedaluwarsa dan di luar radius.
- Tombol "Tulis ke Absensi" per tanggal.
- Klik-through tab Pengaturan di 390px dan 768px.
- Bug KAIH: isi ulang form santri yang sudah ada isiannya.

---

## 6. Pekerjaan berikutnya (belum dikerjakan)

| Prioritas | Item | Catatan |
|---|---|---|
| P1 | Uji staging alur presensi + KAIH | Butuh kredensial. Daftar di §5. |
| — | ~~`min_return_minutes` / WA titik QR~~ | **Dikerjakan sebagian (0118, 2026-12-07)**: `min_return_minutes` kini dibaca `scan_attendance_qr` (jeda + arah masuk/pulang bergantian). `wa_guardian`/`wa_parent` masih belum dibaca — belum ada pengirim WA server-side, perlu keputusan produk. |
| P2 | Mesin pengenalan wajah | Ditunda pemilik produk. Butuh vendor + UI pendaftaran sampel. |
| P2 | Kunci biometrik ke Supabase Vault | Selama di tabel DB, operator `postgres` bisa membaca. |
| P3 | Lembur hari libur | Disebut pemilik produk sebagai ide. Belum ada model data, aturan hitung, atau penyetuju. Jangan dibangun tanpa keputusan produk. |

---

## 7. File utama

```
supabase/migrations/0108..0117        (lihat §2)
src/features/extras/                  kaih.ts, api.ts, hooks.ts, MutabaahTab.tsx,
                                      components/Kaih*.tsx
src/features/students/                tabs/AchievementTab.tsx, achievementMeta.ts,
                                      components/AchievementModal.tsx, DetailAchievementsTab.tsx
src/features/teachers/                tabs/HomeroomTab.tsx, components/TeacherForm.tsx
src/features/classes/tabs/ProgramsTab.tsx
src/features/attendance/settings/     halaman + modal QR/scan + api/hooks (lihat folder)
src/shared/components/TabBar.tsx      dipindah dari features/admin (dipakai admin & presensi)
src/core/providers.tsx                token header tabel
src/index.css                         header tabel + :focus-visible [role=tab]
docs/UI-PATTERN.md                    §1a dua tingkat tab
```
