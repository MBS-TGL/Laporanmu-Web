# ARCHIVE — Kontrak Arsip per Tahun Ajaran

Status: fondasi aktif lewat migrasi `0086` sampai `0094`. Dokumen ini mengikat semua fitur baru.
Baca bersama `AGENTS.md`, `SKILLS.md`, dan `MEMORY.md`.

## Kenapa ini wajib

Data sekolah harus tetap benar sepuluh tahun kemudian. Data 2026/2027 harus tetap menunjuk kelas, nilai, absensi, dan tampilan rapor saat periode itu terjadi, walau santri sudah naik kelas atau template rapor berubah. Karena itu setiap data berperiode wajib terikat ke tahun ajaran dan kelas historis, bukan ke kelas sekarang.

## Prinsip yang tidak boleh dilanggar

1. **Tahun ajaran wajib**. Setiap tabel baru yang isinya terikat waktu wajib punya `academic_year_id uuid references academic_years(id)`.
2. **Isi otomatis di DB**. Tahun diisi trigger, bukan hanya oleh klien. Gunakan `guard_year(kolom_tanggal)` atau `guard_year_month()` yang sudah ada.
3. **Kelas historis dari enrollment**. Untuk data historis, baca `student_enrollments` atau kolom snapshot `class_id` di tabel data. Jangan memakai `students.class_id` untuk periode lampau.
4. **Tahun terkunci berarti read-only**. Trigger `guard_year` menolak INSERT, UPDATE, dan DELETE untuk tahun berstatus `is_locked`.
5. **Final berarti immutable**. Baris rapor dengan `finalized_at` tidak boleh diubah. Hanya RPC `unfinalize_report_cards` yang boleh membuka.
6. **Snapshot tampilan**. Rapor menyimpan `snapshot` berisi `PrintSettings`, kelas, tahun, musyrif, dan label kriteria saat difinalkan. Cetak ulang memakai snapshot itu.
7. **Data yang ikut tercetak ikut dikunci**. Tabel domain yang isinya muncul di kertas rapor (contoh: `halaqah_assessments`) wajib difinalkan bersamaan dengan rapor periode itu. Snapshot rapor hanya satu per kelas, jadi pembekuan per santri harus di baris datanya sendiri (`finalized_at`). Tanpa ini, cetak ulang arsip bisa berbeda dari yang difinalkan.
8. **Soft delete**. Data operasional memakai `deleted_at`, bukan hard delete.
9. **Isolasi entity**. Tabel baru ikut pola `entity_id` dan `current_entity_id()`. Header entity hanya dipercaya bila user tercatat di `entity_members`. Staf baru otomatis menjadi anggota entity default saat role aktif.
10. **Backfill, bukan asumsi**. Migrasi wajib mengisi tahun untuk baris lama dari tanggal atau periode yang ada.
11. **Uji perubahan**. Tambah test murni untuk helper periode dan jalankan `tsc`, `npm test`, dan `npm run build`.

## Peta cakupan sekarang

Sudah bertahun dan dijaga trigger:
`student_enrollments`, `classes`, `class_subjects`, `grade_configs`, `assessments`, `assessment_scores`, `student_monthly_reports`, `student_semester_reports`, `student_attendance`, `student_daily_activities`, `subject_attendance`, `spp_components`, `spp_obligations`, `spp_payments`, `cocurricular_scores`, `graduation_checks`, `time_slots`, `reports`, `tahfidz_records`, `wafa_progress`, `halaqah_attendance`, `halaqah_assessments`, `ekskul_attendance`, `savings_transactions`, `book_loans`, `health_logs`, `counseling_logs`, `leave_permits`, `gate_logs`, `mutabaah_logs`.

Tahun diturunkan dari baris induk (bukan dari kolom tanggal):
`halaqah_assessment_items` lewat trigger `sync_halaqah_item_year` ke `halaqah_assessments` (pola yang sama dengan `assessment_scores`).

Ditambah 0175–0176: `admission_tests` (guard `scheduled_date`), `visits`
(guard `planned_at`), dan `pickups` (guard `out_at`). `admissions` mendapat
kolom `batch`, `recheck_docs`, `recheck_fee_paid`, `recheck_completed_at`, dan
`converted_student_id`; tahun tetap diturunkan dari `created_at` oleh trigger
lamanya. Semua tabel baru ini juga punya `entity_id` + policy restrictive
`entity_scope`, RLS staf, dan RBAC restrictive (modul `admissions` /
`leave_permit`).

7 KAIH (0108): `mutabaah_habits` adalah master nasional lintas entity;
`mutabaah_items` per entity (tanpa tahun) dan `mutabaah_logs` berperiode
(`log_date` + `academic_year_id`, trigger `guard_year`).

Presensi event (0111): `attendance_events` berperiode (`scanned_at` +
`academic_year_id`, trigger `guard_year`). `student_attendance` tetap sumber
absensi bulanan. `attendance_qr_points` dan `attendance_shifts` adalah master
per entity (tanpa tahun).

Bertahun secara tidak langsung (lewat relasi):
`schedules` lewat `class_id` ke `classes`, `extracurricular_members` lewat kegiatan dan santri.

Belum bertahun dan perlu audit sebelum dianggap arsip:
`halaqah_members`, `extracurricular_members`, `announcements`, `inventory_movements`, `savings_accounts`, `books`.

Sejak 0094, tabel berikut punya `academic_year_id` dan trigger kunci:
`academic_calendar_events`, `admissions` (dari `created_at`), `cbt_exams` (dari `class_subjects`), `cbt_attempts` (dari `cbt_exams`), `suspensions` (dari `start_date`), `official_letters` (dari `issued_date`), `teacher_attendance` (dari `date`).

Entity per lembaga sekarang mencakup juga master (`dorms`, `books`, `point_rules`, `worship_items`, `health_medicines`, `rooms`) dan operasional (`admissions`, `admission_tests`, `announcements`, `cbt_*`, `instruments`, `worship_*`, `suspensions*`, `official_letters`, `teacher_attendance`, `attendance_machines`, `machine_attendance_logs`, `academic_calendar_events`, `visits`, `pickups`).
Masih master platform bersama: `subjects`, `roles`, `feature_flags`, `app_settings`. `school_settings` belum per entity karena PK satu baris; perlu migrasi dan perubahan klien terpisah.

## Siklus hidup periode

1. **Draft**: data boleh diisi dan diedit.
2. **Final**: rapor difinalkan, snapshot disimpan, edit ditolak.
3. **Locked**: tahun ajaran ditutup lewat `lock_academic_year`, semua tulis ditolak trigger.
4. **Unlock**: hanya developer atau admin, lewat RPC, untuk koreksi darurat.

## Checklist tabel berperiode baru

- [ ] Migrasi menambah `academic_year_id` dengan FK ke `academic_years`.
- [ ] Migrasi menambah `entity_id` dan policy restrictive `entity_scope`.
- [ ] Backfill baris lama dari kolom tanggal atau periode.
- [ ] Index pada `academic_year_id` (partial, `where deleted_at is null` bila ada).
- [ ] Trigger `guard_year` atau `guard_year_month` terpasang.
- [ ] RLS memakai `is_staff*` dan `entity_id` bila relevan.
- [ ] Query klien menampilkan pemilih tahun (`useActiveYear` / `YearSelect`) dan memfilter tahun.
- [ ] Baris historis tidak membaca `students.class_id`.
- [ ] Bila ada status final, sediakan snapshot dan blokir edit.

## Verifikasi SQL wajib setelah migrasi

```sql
-- 1. Baris periode yang tahunnya belum terisi
select 'student_monthly_reports' as tabel, count(*) filter (where academic_year_id is null) as kosong
  from public.student_monthly_reports
union all
select 'student_attendance', count(*) filter (where academic_year_id is null)
  from public.student_attendance
union all
select 'reports', count(*) filter (where academic_year_id is null)
  from public.reports;

-- 2. Enrollment ganda pada tahun yang sama
select student_id, academic_year_id, count(*)
  from public.student_enrollments
 where deleted_at is null
 group by 1, 2 having count(*) > 1;

-- 3. Rapor final tanpa snapshot
select count(*) from public.student_semester_reports
 where finalized_at is not null and snapshot is null;

-- 4. Kunci tahun bekerja (harus gagal dengan P0001)
select public.lock_academic_year((select id from public.academic_years order by name desc limit 1));
```

### Verifikasi khusus `0142_archive_guard_gaps.sql`

```sql
-- 1. Tidak ada lagi baris tanpa tahun pada tabel yang baru diperbaiki
select 'student_achievements' as tabel, count(*) filter (where academic_year_id is null) as kosong
  from public.student_achievements
union all
select 'mass_returns', count(*) filter (where academic_year_id is null)
  from public.mass_returns
union all
select 'tahfidz_targets', count(*) filter (where academic_year_id is null)
  from public.tahfidz_targets;

-- 2. Ketiga trigger benar-benar terpasang
select c.relname as tabel, t.tgname as trigger
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and t.tgname in ('trg_tahfidz_targets_year', 'trg_achievements_year', 'trg_mass_returns_year')
 order by 1;

-- 3. Tahun terkunci harus menolak (uji di staging, jangan di produksi)
--    update public.tahfidz_targets set target_juz = target_juz
--     where academic_year_id = (select id from public.academic_years where is_locked limit 1);
--    -> diharapkan ERROR P0001 (tahun ajaran terkunci)
```

## Hasil audit kontrak (Desember 2026)

Audit otomatis per tabel ada di `src/shared/archiveContract.test.ts`. Penjaga itu
memeriksa setiap tabel era 0100+: punya `academic_year_id` berarti wajib punya
trigger penjaga tahun **dan** index yang memuat `academic_year_id`.

**Sudah ditutup di `0142_archive_guard_gaps.sql`:**
- `tahfidz_targets`, `student_achievements`, `mass_returns` dibuat di `0103`
  dengan `academic_year_id` tetapi **tidak pernah** dipasangi `guard_year` —
  satu-satunya kata `guard_year` di berkas itu ada di komentar. Rapor mencetak
  target tahfidz dan prestasi, jadi tanpa trigger ini cetak ulang arsip bisa
  berbeda dari yang difinalkan.
- Index tahun yang hilang: `asset_tickets`, `asset_loans`,
  `helpdesk_tickets`, `lms_submissions`, `student_achievements`,
  `mass_returns`.

**Status penerapan: SUDAH DIJALANKAN dan DIVERIFIKASI (2026-12-10).**
Hasil verifikasi di database: 0 baris tanpa tahun pada ketiga tabel, ketiga
trigger penjaga ada (`trg_tahfidz_targets_year`, `trg_achievements_year`,
`trg_mass_returns_year`), dan keenam index tahun ada.

Karena trigger kini aktif, simpan ke ketiga tabel bisa DITOLAK pada tahun yang
dikunci. Semua jalur tulisnya sudah memberi pesan gagal:
`AchievementTab`, `DetailAchievementsTab`, `TahfidzTargetsTab` (dua jalur).
`mass_returns` belum punya UI pemakai (`useSaveMassReturn`/`useDeleteMassReturn`
baru dideklarasikan, belum dipanggil), jadi tidak ada jalur yang perlu diberi
pesan untuk tabel itu.

**Menunggu keputusan pemilik (sengaja belum diubah):**
- `classes`, `time_slots`, `student_enrollments`, `cocurricular_scores`,
  `graduation_checks` punya `academic_year_id` tetapi belum ber-trigger
  penjaga. Menguncinya mengubah perilaku admin yang sudah berjalan (misalnya
  memindahkan santri setelah tahun ditutup), jadi perlu persetujuan dulu.
- `grade_configs` belum punya index tahun (murni performa).
- `care_journals` tidak punya `academic_year_id` sama sekali, padahal `0103`
  menyebutnya terikat waktu. Menambahkannya perlu backfill dari kolom tanggal
  yang harus dipastikan dulu namanya.
- `employee_categories` tidak punya `entity_id`; kemungkinan memang master
  global, tetapi belum dikonfirmasi.

## Utang teknis (prioritas)

**P1, wajib sebelum disebut matang**
- Audit cakupan tahun untuk tabel yang belum bertahun.
- Pertimbangkan `not null` untuk `academic_year_id` pada tabel yang tanggalnya selalu ada, setelah backfill bersih.
- Snapshot daftar santri dan hasil cetak (PDF atau HTML) saat finalisasi, bukan hanya setting tampilan.
- Uji isolasi dua entity di staging sebelum produksi.

**Selesai di 0092**
- Header entity divalidasi lewat `entity_members`.
- `entity_id` tersebar dan dijaga RLS restrictive di tabel operasional.
- Bypass finalisasi lewat `set_config` ditutup.
- `archive_integrity()` tersedia untuk memantau tahun kosong.

**P2, skalabilitas big data**
- `fetchAllMonthlyRows` dan `fetchAllSemesterRows` menarik seluruh riwayat tanpa batas. Tambah filter tahun wajib atau pagination.
- Siapkan index komposit `(academic_year_id, period)` untuk tabel besar.
- Bila volume tumbuh, pertimbangkan partisi per `academic_year_id`.
- Lengkapi `entity_id` pada tabel operasional agar isolasi lembaga konsisten.

**P3, operasional**
- Job integritas berkala untuk cek tahun kosong, enrollment ganda, dan final tanpa snapshot.
- Uji DB di CI (pgTAP atau SQL smoke) selain test klien murni.

## Aturan dokumentasi

Setiap perubahan skema arsip wajib memperbarui dokumen ini dan mencatat keputusan di `MEMORY.md`. Fitur baru yang melewati checklist di atas dianggap belum selesai.
