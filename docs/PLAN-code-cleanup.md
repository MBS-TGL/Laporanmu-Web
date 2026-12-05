# PLAN: Code Cleanup - Orphan, Redundansi, dan Kerapian Repo

> Status dokumen: **DRAFT**, disusun 2026-12-01 dari audit read-only terhadap working tree `main` (HEAD `3fd63f0`).
> Fokus dokumen: menata kembali file/folder/kode yang mati, dobel, atau melanggar konvensi repo tanpa mengubah perilaku fitur.
> Scope eksekusi: **F1 sampai F4** (disetujui user). Prioritas: **F1** aman, **F2** migrasi/docs, **F3** konsolidasi, **F4** refaktor berat.
> Tanda: `[ ]` belum, `[~]` sedang, `[x]` selesai. Urutan: F1 -> F2 -> F3 -> F4. Verifikasi tiap phase sebelum lanjut.

## Keputusan terkunci

| # | Keputusan user | Konsekuensi |
|---|---|---|
| 1 | Nama file | `docs/PLAN-code-cleanup.md`, mengikuti gaya `docs/PLAN-wafa-progress.md` |
| 2 | Scope | Semua phase F1-F4 dikerjakan, bukan hanya yang aman |
| 3 | 3 orphan | `PublicShell.tsx`, `Reveal.tsx`, `ClassGrid.tsx` **dihapus**, dokumen yang menyebutnya dikoreksi |
| 4 | Migrasi | Rename nomor dulu (hanya yang untracked), lalu commit 6 SQL + `PLAN-wafa-progress.md` |
| 5 | 8 ImportModal | Ekstrak helper ke `shared/`, biarkan modal kompleks, dokumentasikan pengecualian; **tanpa** konsolidasi paksa ke `ImportWizard` |

## Temuan terverifikasi

Audit dilakukan dengan dependency graph import/export seluruh `src/`, `wc -l`, `grep`, `git ls-files`, dan `git check-ignore`. Semua temuan di bawah sudah dicek ulang, bukan dugaan.

### A. Orphan / dead code

| File / simbol | Bukti | Perlakuan |
|---|---|---|
| `src/features/public/PublicShell.tsx` (182 baris) | Nol import di seluruh repo. Hanya disebut di `AGENTS.md:12`, `MEMORY.md`, `SKILLS.md:279`, dan plan `.zcode/` yang usang. Router merender public page tanpa komponen ini | Hapus + koreksi dok |
| `src/features/public/Reveal.tsx` | Nol import. `MEMORY.md` justru mencatat "skip migrasi `Reveal.tsx`". Shell beranimasi memakai `motion` variants | Hapus |
| `src/features/report-cards/components/ClassGrid.tsx` (89 baris) | Nol import. `CardsPage.tsx` punya `ClassRow` lokal yang melakukan hal sama | Hapus |
| `src/features/public/hooks.ts`: `useInView`, `useScrollSpy` | Hanya `useCountUp` yang dipakai (`ResultScreen.tsx:11`) | Hapus ekspor mati |
| `src/features/report-cards/print/fonts.ts`: `RAPORT_FONT_LINKS`, `preloadRaportFonts` | Nol konsumen; `printDocument.ts:3-6,134-138` meng-hardcode link dan `document.fonts.load` yang sama | Hapus, biarkan hardcode di printDocument |

**Regresi dokumentasi penting.** `MEMORY.md:12` mengklaim `LandingPage.tsx` sudah jadi orchestrator 31 baris dengan `public/components/` (9 komponen), `landingData.ts`, dan `landing.css`. Realita di working tree: `LandingPage.tsx` **1.147 baris** dan tiga artefak itu **tidak ada**. Ini persis skenario workspace-reset yang diperingatkan `MEMORY.md:11`. Perlakuan ada di F4, jangan diasumsikan sudah ada.

### B. Redundansi

| Temuan | Skala | Perlakuan |
|---|---|---|
| 8 `ImportModal.tsx` (`dorms`, `extracurricular`, `gate`, `health`, `leave-permit`, `students`, `teachers`, `schedules`), 775-1.288 baris | `shared/import/ImportWizard.tsx` (430 baris, aturan "wajib dipakai") hanya 2 konsumen (`cbt`, `classes`). `MEMORY.md` mengeksempsikan students/teachers/attendance/schedules/machines karena mapping kompleks; `dorms`/`ekskul`/`gate`/`health`/`leave-permit` **tidak** termasuk pengecualian | Ekstrak helper; dokumentasikan exemp (F3) |
| Helper `normHeader`, `autoMatch`, `columnLetter`, `sampleValues`, `byNaturalOrder`, `downloadTemplate` | Identik byte-for-byte di `dorms/importParse.ts`, `extracurricular/importParse.ts`, `health/importParse.ts`, `leave-permit/permitValidation.ts`, `students/importParse.ts`, `teachers/components/ImportModal.tsx`, `gate/components/ImportModal.tsx` | Pindah ke `shared/import/` (F3) |
| I/O `XLSX.read` + `sheet_to_json` + `Papa.parse` | Di-duplikat 7 kali walau `shared/import/readFile.ts:10-47` sudah ada; `downloadCsv` 6 kali vs `readFile.ts:50` / `shared/utils/csv.ts:5` | Satukan dengan converter injectable (F3) |
| `extracurricular/useAttendance.tsx` (361) vs `halaqah/usePresensiGrid.tsx` (405) | **335 baris identik** (`UndoSnapshot`, undo 30 langkah, drag, `NEXT_STATUS`, toast, save). Komentar di file pertama mengakui copy | `shared/hooks/useAttendanceGrid.ts` (F3) |
| WA: `renderTemplate(body, fields)` | 9 salinan (`attendance/waAuto.ts`, `behavior/waAuto.ts`, `cbt/waAuto.ts`, `counseling/waAuto.ts`, `finance/reminders.ts`, `finance/waAuto.ts`, `library/waAuto.ts`, `savings/waAuto.ts`, `worship/waAuto.ts`); query `students` identik 5 kali; `students/wa.ts:64` punya `renderWaMessage` serupa | `shared/utils/wa.ts` (F3) |
| Array bulan/hari | ~10 salinan (`attendance/constants.ts`, `report-cards/constants.ts`, `CheckPage.tsx`, `VerifyPage.tsx`, `portal/*`, `students/DetailDrawer.tsx`, `finance/sppUtil.ts`, `teachers/attendance/recap.ts`, `schedules/*`). Ada drift `Mei`/`Agu` vs `Agustus` | Satu modul konstanta (F3) |
| `STATUS_META` / `GENDER_LABEL` | Dobil di `suspension/DetailDrawer.tsx:53` vs `SuspensionPage.tsx:36`; `students/status.tsx` vs `teachers/status.tsx` vs `dorms/TabPlacements.tsx`; drift "Pulang cepat" vs "Pulang Awal" di `portal/AttendancePanel.tsx:8-11` | Satukan yang identik, pertahankan yang domain-specific (F3) |
| Helper kecil | `formatRupiah` (`finance/sppUtil.ts:64` = `savings/api.ts:90`), `normalizePhone`, `sha256Hex`, `formatSize`, `safeFileName`, `isWeekendDay`, `isTypingTarget`, `monthRange`, `levenshtein`, `isSmaGrade`, `chunk` | `shared/utils/` (F3) |
| Warna hardcoded | `#64748b` 125x, `#4f46e5` 74x, `#e2e8f0` 57x, `#94a3b8` 45x. `MEMORY.md:18` mengklaim "nol sisa `#94a3b8`", sudah tidak benar repo-wide | Token palette, bukan penghapusan membuta (F3) |
| Query Supabase identik | `id, name, registration_code, classes!students_class_id_fkey(name)` di `extracurricular/api.ts:115`, `gate/api.ts:145`, `health/api.ts:151`. **Jangan** menyentuh FK hint di `halaqah/api.ts` (`RECORD_SELECT`/`BOOK_SELECT`, `MEMORY.md:176`) | Evaluasi di F3, FK hint dikecualikan |

### C. Struktur & konvensi

- **43 file > 600 baris**. Teratas: `attendance/AttendancePage.tsx` 1.619, `public/ExamPage.tsx` 1.421, `teachers/components/DataTab.tsx` 1.310, `teachers/components/ImportModal.tsx` 1.288, `students/api.ts` 1.281, `report-cards/InputPage.tsx` 1.192, `teachers/attendance/AttendancePage.tsx` 1.162, `public/CheckPage.tsx` 1.160, `public/LandingPage.tsx` 1.147, `report-cards/PreviewPage.tsx` 1.135, `report-cards/print/PrintCard.tsx` 1.101.
- Raw AntD Modal: `report-cards/components/TemplateTab.tsx:653` (`<Modal>`), `leave-permit/components/PermitColumns.tsx:114,123` (`modal.confirm()`). 115 file lain memakai `AppModal`.
- Nama > 2 kata: `StudentSubjectRecap`, `StudentAttendanceRecap`, `StudentWorshipRecap`, `DetailInfoTab`, `DetailBehaviorTab`, `DetailWafaTab`, `ConfirmRunModal`, `UserListMobile`, `SendPushModal`, `EssayGradingModal`, `QuestionsEditorModal`, `GenerateObligationsModal`, `RaporRadarChart`, `ExamQuestionBody`, `WorshipImportModal`, `ClassAnalyticsDrawer`, `WorshipPrintSheet`.
- Nama Indonesian yang bukan pengecualian Glossary: `Presensi*` (harus `Attendance*`), `KelompokTab`, `PrestasiTab`, `WaliTab`/`WaliCards` (harus `Guardian*`), `DisiplinPage` (harus `DisciplinePage`), `raporUtil`, `RaporTab`. Istilah `tahfidz`, `halaqah`, `setoran` **diperbolehkan**.
- `students/PromotePage.tsx:79` mengekspor `PromoteModal`, bukan `Page`. Hook tanpa JSX berekstensi `.tsx`: `halaqah/usePresensiGrid.tsx`, `extracurricular/useAttendance.tsx`, `students/components/useStudentActions.tsx`.
- `?tab=` non-English: `?tab=surat-resmi`, `?tab=sesi`, `?tab=prestasi`, `?tab=kelompok`, `?tab=wudhu`, `?tab=hafalan_hadist`, `?tab=hafalan_doa`. Route nilai wajib English (`AGENTS.md:8`).
- `shared/constants/navItems.tsx:92` memakai `/teaching-load` (alias yang di-redirect di `router.tsx:253`), bukan kanonik `/teachers?tab=workload`.
- 17 file `.tsx` hanya mengekspor non-komponen (`admin/usersMeta.tsx`, `dorms/meta.tsx`, `students/status.tsx`, `teachers/status.tsx`, `shared/constants/navItems.tsx`, `shared/components/ActionsSlot.tsx`, dll). Linter senyap karena `allowConstantExport: true`, tapi melanggar `MEMORY.md:77`.
- "Page" yang sebenarnya tab: `students/AlumniPage.tsx`, `students/ArchivePage.tsx`, `teachers/LoadPage.tsx`, `grades/LegerPage.tsx`, `insights/InsightsPage.tsx`, `suspension/SuspensionPage.tsx`, `counseling/letters/LettersPage.tsx`, `attendance/machines/AttendancePage.tsx`, `teachers/attendance/AttendancePage.tsx`.

### D. Repo, migrasi, dan dokumentasi

- Tracked tapi seharusnya di-ignore: `.commandcode/settings.json`, `.commandcode/taste/taste.md`, `.commandcode/taste/taste/taste.md` (stub self-referential). `git check-ignore` -> NOT IGNORED.
- Untracked dan tidak ter-ignore, akan ikut `git add .` serta dilayani Vite: `public/logo-icon(1).png`, `public/logo-laporanmu(1).png`, `public/stitch_login_page_redesign/DESIGN.md`, `public/stitch_login_page_redesign (1)/DESIGN.md` (isi berbeda), `public/logo-laporanmu-sm.webp` (tidak direferensikan code).
- 6 migrasi untracked: `0077_wafa_progress.sql`, `0078_admin_wafa.sql`, `0078_report_template.sql`, `0079_report_logo_bucket.sql`, `0079_wafa_backfill.sql`, `0080_halaqah_wafa.sql`. `0077` dan `0078_admin_wafa` tercatat sudah dijalankan di produksi.
- Duplikat nomor: `0021` (x2, tracked), `0073` (x2, tracked), `0074` (x2, tracked), `0078` (x2, untracked), `0079` (x2, untracked). Gap `0063` (tidak ada di antara `0001`-`0080`).
- `0073_prestasi_entries.sql` sudah hilang dari filesystem dan `git log --all` (`MEMORY.md:211-212`: dibatalkan). Tidak perlu diapa-apakan.
- `0078_report_template.sql` **benar-benar menambah kolom** `alter table public.school_settings add column if not exists report_template jsonb ...`. Ini membantah klaim `MEMORY.md:115` "tanpa migrasi baru". Koreksi di F2.
- Docs: `PLAN-rapor-pondok.md` (root) sudah selesai, `docs/PLAN-pusat-tugas-v2.md` dibuang dan merujuk `docs/tasks-recon.md` yang tidak ada, `docs/PLAN-wafa-progress.md` untracked tapi direferensikan `MEMORY.md:82,88,101`, `docs/PLAN-Admin-Improvements.md` sebagian usang, `README.md` masih menyebut migrasi `0001`-`0008` dan role `pengurus`.
- `.zcode/` (46 file plan, ignored) dan `dist/` (10 MB, ignored) tidak perlu dihapus; regenerable.

## F1 - Perbaikan aman

- `[ ]` Hapus `PublicShell.tsx`, `Reveal.tsx`, `ClassGrid.tsx`. Cek ulang `grep -rn` untuk ketiganya sebelum commit.
- `[ ]` Koreksi `AGENTS.md:12`, `SKILLS.md:279`, dan entri `MEMORY.md` yang masih menyebut ketiganya sebagai komponen aktif.
- `[ ]` Hapus `useInView`/`useScrollSpy` dari `public/hooks.ts` dan `RAPORT_FONT_LINKS`/`preloadRaportFonts` dari `print/fonts.ts`.
- `[ ]` Hapus `public/logo-icon(1).png`, `public/logo-laporanmu(1).png`, kedua folder `stitch_login_page_redesign*/`; evaluasi `logo-laporanmu-sm.webp` (hapus jika memang tak dipakai).
- `[ ] `git rm --cached .commandcode/{settings.json,taste/taste.md,taste/taste/taste.md}`; tambahkan `.commandcode/` dan pola `(1)` ke `.gitignore`.
- `[ ]` Ganti `<Modal>` di `TemplateTab.tsx:653` dengan `AppModal`; ganti `Modal.useModal()` di `PermitColumns.tsx` dengan `App.useApp()` yang sudah dipakai `PermitPage.tsx:63`.
- `[ ]` `navItems.tsx:92`: `/teaching-load` -> `/teachers?tab=workload`.
- `[ ]` Verifikasi F1 (lihat bagian Verifikasi) sebelum lanjut.

## F2 - Migrasi dan dokumentasi

**Strategi rename (konservatif).** Supabase melacak migrasi ter-apply dari **nama file**. Jangan rename file yang sudah ter-apply di produksi, karena itu bisa membuat migrasi lama dianggap hilang dan yang baru dijalankan ulang.

- `[ ]` **Jangan rename** `0021`/`0073`/`0074` (tracked, duplikat historis), `0077`, `0078_admin_wafa`, `0080` (sudah dijalankan). Gap `0063` didokumentasikan sebagai harmless, bukan diisi dengan renumbering massal.
- `[ ]` Rename hanya yang untracked dan belum ter-apply lewat CLI:
  - `0078_report_template.sql` -> `0081_report_template.sql` (SQL idempoten `add column if not exists`, aman walau pernah dijalankan manual)
  - `0079_report_logo_bucket.sql` -> `0082_report_logo_bucket.sql` (catatan header: manual via SQL editor)
  - `0079_wafa_backfill.sql` -> `0083_wafa_backfill.sql` (script backfill satu kali, bukan schema migration; jika ternyata sudah dijalankan, cukup arsipkan)
- `[ ]` Commit 6 SQL + `docs/PLAN-wafa-progress.md` bersamaan (dokumen direferensikan `MEMORY.md`, tapi masih untracked).
- `[ ]` Koreksi `MEMORY.md:115`: `report_template` ternyata punya migrasi `0078_report_template.sql`.
- `[ ]` Arsipkan `PLAN-rapor-pondok.md` ke `docs/archive/`; minta keputusan/user atau tandai `docs/PLAN-pusat-tugas-v2.md` sebagai abandon (referensi `tasks-recon.md` tidak ada); pangkas bagian selesai di `PLAN-Admin-Improvements.md`; refresh `README.md` (migrasi sampai `0083`, role `manager`, port 5174).
- `[ ]` Verifikasi F2 sebelum lanjut.

## F3 - Konsolidasi helper

- `[ ]` Buat `shared/import/parseHelpers.ts`: `normHeader`, `autoMatch`, `columnLetter`, `sampleValues`, `byNaturalOrder`, `downloadTemplate`. Update 7 konsumen, hapus salinan lokal.
- `[ ]` Perluas `shared/import/readFile.ts` dengan converter injectable agar 7 duplikat I/O bisa memakai satu jalur; satukan `downloadCsv` ke `downloadCsvBlob`.
- `[ ]` Buat `shared/hooks/useAttendanceGrid.ts` dari `useAttendance.tsx` + `usePresensiGrid.tsx` (335 baris identik). `extracurricular`/`halaqah` tinggal mengcustom hook.
- `[ ]` Pindah `renderTemplate` WA ke `shared/utils/wa.ts`; satukan 5 query `students` identik. Pertahankan `students/wa.ts` sebagai re-export untuk konsumen lama (`MEMORY.md:222`).
- `[ ]` Satukan konstanta bulan/hari, `STATUS_META`/`GENDER_LABEL` yang identik, dan helper kecil (`formatRupiah`, `sha256Hex`, `formatSize`, dll) ke `shared/`. Pertahankan beda domain yang disengaja (`MEI/AGU` vs `Agustus` -> pilih satu, `Pulang Awal` vs `Pulang cepat` -> pakai Glossary).
- `[ ]` Ekstrak warna yang berulang ke token palette di satu modul; jangan hapus warna yang punya alasan desain tercatat.
- `[ ]` Dokumentasikan pengecualian ImportModal di PLAN ini + `MEMORY.md`: students/teachers/attendance/schedules/machines sengaja custom; sisanya wajib `ImportWizard`.
- `[ ]` Tidak menyentuh FK hint `halaqah/api.ts` `RECORD_SELECT`/`BOOK_SELECT` (`MEMORY.md:176`).
- `[ ]` Verifikasi F3 (tsc + seluruh test) sebelum lanjut.

## F4 - Refaktor besar

- `[ ]` Pecah 43 file > 600 baris per batch folder, mulai dari `attendance/AttendancePage.tsx` (1.619), `teachers/components/DataTab.tsx` (1.310), `students/api.ts` (1.281), `report-cards/InputPage.tsx` (1.192), lalu 8 ImportModal. Target < 600 baris per halaman (`AGENTS.md:7`).
- `[ ]` Reinstate refactor `LandingPage.tsx` sesuai `MEMORY.md:12`: orchestrator ramping, 9 komponen di `public/components/`, `landingData.ts`, `landing.css`. **Jangan menganggap file itu sudah ada**, buat dari nol bila perlu.
- `[ ]` Rapikan naming: `Presensi*` -> `Attendance*`, `KelompokTab` -> `GroupTab`, `PrestasiTab` -> `AchievementTab`, `Wali*` -> `Guardian*`, `DisiplinPage` -> `DisciplinePage`, `raporUtil` -> `reportUtil`, `RaporTab` -> `ReportTab`. `PromotePage.tsx` -> `PromoteModal.tsx` atau ekstrak Page-nya.
- `[ ]` Hook tanpa JSX `.tsx` -> `.ts`. Ekspor non-komponen keluar dari file komponen (`MEMORY.md:77`), termasuk dua file dengan `eslint-disable react-refresh`.
- `[ ]` Rapikan `?tab=` nilai ke English: `surat-resmi` -> `letters`, `sesi` -> `sessions`, `prestasi` -> `achievements`, `kelompok` -> `groups`, `wudhu` -> `ablution`, `hafalan_hadist` -> `hadith`, `hafalan_doa` -> `dua`. Update router + semua deep link (`CounselingPage`, `AttendancePage`, `HalaqahPage`, `WorshipPage`).
- `[ ]` Evaluasi "Page" yang sebenarnya tab: pindah ke `tabs/XTab.tsx` sesuai `AGENTS.md:2`, kecuali yang memang workflow penuh (`report-cards/input/:classId`, `preview/:classId`, `grades/:classSubjectId`).
  - `[x]` **Admin selesai (2026-12-02)**: 12 tab admin + `InsightsPage` dipindah ke `admin/tabs/{Overview,Insights,Users,Roles,Flags,Automation,Integrations,PortalAccess,Database,Trash,Storage,Media,Audit}Tab.tsx`; `AdminPage.tsx` tetap shell route. `UsersPage` (796 baris) hanya di-rename — pemecahan menyusul di batch file >600 baris.
- `[ ]` Verifikasi F4 penuh + update `MEMORY.md` dengan keputusan dan gotcha baru.

## Verifikasi tiap phase

```
npm run lint
npx tsc -b
npm run test        # vitest run; baseline 477/477 di MEMORY.md:18
npm run build
curl -I http://localhost:5174    # dev server milik user, jangan jalankan npm run dev sendiri
```

- `AGENTS.md`: selalu pakai `localhost:5174`; 5173/5199 adalah V1.
- F1 dan F4 menyentuh UI: cek 390 px dan 768 px, `scrollWidth === clientWidth`, 0 console error, modal buka/tutup dengan Escape, target sentuh 44 px (skill `antislop-layoutmobile`).
- Jangan klaim "lint bersih" tanpa menjalankan perintah; `MEMORY.md` mencatat baseline dan WIP `CheckPage.tsx` sempat 2 problem.

## Decision log dan risiko

- 2026-12-01: semua 5 keputusan user tercatat di tabel "Keputusan terkunci".
- Risiko migrasi: rename file ter-apply = migrasi bisa terulang. Mitigasi: rename hanya yang untracked, SQL dibuat idempoten, jangan `supabase db push` untuk migrasi manual (pola `0059`, `MEMORY.md:156`).
- Risiko F4: perubahan `?tab=` memutus bookmark/deep link lama. Mitigasi: daftar alias redirect di `ALIAS_REDIRECTS` (`router.tsx`) atau terima break dengan catatan di `MEMORY.md`.
- Risiko naming massal: `Presensi`/`Wali` juga dipakai di DB value dan teks lama. Mitigasi: ubah identifier saja; copy UI mengikuti `docs/GLOSSARY.md`; jangan rename kolom DB tanpa migrasi.
- `MEMORY.md` dan `AGENTS.md` perlu diperbarui setelah tiap phase signifikan (`AGENTS.md` aturan 10).
