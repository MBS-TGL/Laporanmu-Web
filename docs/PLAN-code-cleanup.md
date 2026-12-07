# PLAN: Code Cleanup — Orphan, Redundansi, dan Kerapian Repo

> Status: **REVISI 2**, diperbarui 2026-12-07 dari audit read-only terhadap working tree `main`.
> Revisi 1 (2026-12-01, HEAD `3fd63f0`) sudah usang di beberapa titik — lihat §Koreksi Revisi 2.
> Fokus revisi ini: **refresh temuan + pertajam F3 (redundansi kode) dan strategi migrasi**. F1 jadi quick win; F4 hanya dicatat.
> Tanda: `[ ]` belum, `[~]` sedang, `[x]` selesai. Urutan: F1 -> F3 -> migrasi -> F4.

## Keputusan terkunci

| # | Keputusan user | Konsekuensi |
|---|---|---|
| 1 | Nama file | `docs/PLAN-code-cleanup.md` |
| 2 | Scope revisi | Refresh temuan terbaru + pertajam **F3** dan **migrasi**. F1 quick win; F4 tidak dijadwalkan ulang detail |
| 3 | Orphan | Hapus yang **terbukti 0 import**: `ClassGrid.tsx`, `Reveal.tsx`, `useInView`/`useScrollSpy`. `PublicShell.tsx` **DIPERTAHANKAN** (lihat koreksi) |
| 4 | Redundansi impor | Ekstrak helper ke `shared/`; **jangan** paksa semua modal ke `ImportWizard` (mapping kompleks tetap custom) |
| 5 | Migrasi | **Baseline squash ke depan**: `pg_dump --schema-only` → `0000_baseline.sql`, arsip 124 file lama ke `_archive/`, mulai penomoran baru + aktifkan ledger |

## Koreksi Revisi 2 (wajib dibaca)

Draft revisi 1 menempatkan `PublicShell.tsx` sebagai orphan dan memasukkannya ke daftar hapus. **Itu sekarang salah.** Terverifikasi 2026-12-07:

- `src/features/quran/QuranPage.tsx:16,36-38` meng-import dan merender `PublicShell`. Grep `from '.*PublicShell'` = 1 konsumen nyata.
- `MEMORY.md:189,976,994,2012` memperlakukannya sebagai shell publik aktif (`/check`, `/verify`, `/login`).
- `AGENTS.md:12` dan `SKILLS.md:284` menyebutnya sebagai shell bersama.

⚠️ **Jangan hapus `PublicShell.tsx`.** Koreksi baris orphan di tabel F1 revisi 1.

Klaim revisi 1 yang **tetap valid** (diverifikasi ulang): `ClassGrid.tsx` 0 import, `Reveal.tsx` 0 import, `useInView`/`useScrollSpy` 0 import (hanya `useCountUp` yang dipakai `ResultScreen.tsx:11`).

## Temuan terverifikasi (2026-12-07)

### A. Orphan / dead export (aman dihapus)

| File / simbol | Bukti | Perlakuan |
|---|---|---|
| `src/features/report-cards/components/ClassGrid.tsx` (89 baris) | `grep "from '.*ClassGrid'"` = 0 | Hapus |
| `src/features/public/Reveal.tsx` | `grep "from '.*Reveal'"` = 0. Komentar `index.css:574` & `hooks.ts:32` hanya sebut nama | Hapus |
| `src/features/public/hooks.ts`: `useInView`, `useScrollSpy` | 0 import; hanya `useCountUp` dipakai `ResultScreen.tsx:11` | Hapus 2 ekspor, sisakan `useCountUp` |
| ~~`PublicShell.tsx`~~ | **Dipakai `quran/QuranPage.tsx`** | **Jangan hapus** — koreksi revisi 1 |

### B. Redundansi (inti F3)

**B1. Helper parser impor disalin byte-for-byte.** Dibandingkan langsung; `normHeader`, `autoMatch`, `columnLetter`, `sampleValues` identik di:
`dorms/importParse.ts:136-169`, `extracurricular/importParse.ts:132-165`, `students/importParse.ts:306-339`, `health/importParse.ts:279+`, `teachers/components/ImportModal.tsx:278-311`, `gate/components/ImportModal.tsx:84-141`.

**B2. I/O file diduplikasi.** `Papa.parse` / `XLSX.read` / `sheet_to_json` muncul di 9 file meski `shared/import/readFile.ts` (`readSheet`, `downloadCsvRows`, `downloadErrorCsv`) sudah ada.

**B3. WA `renderTemplate` 9 salinan identik** (`body.replace(/\{(\w+)\}/g, …)`):
`attendance/waAuto.ts:18`, `behavior/waAuto.ts:15`, `cbt/waAuto.ts:17`, `finance/waAuto.ts:20`, `finance/reminders.ts:19`, `library/waAuto.ts:18`, `office/waNotice.ts:22`, `savings/waAuto.ts:20`, `worship/waAuto.ts:25`.
`shared/utils/wa.ts` saat ini **hanya** `waPhoneDigits`/`waLink`/`canWhatsApp` — belum ada `renderTemplate`. `students/wa.ts:64` punya varian `renderWaMessage` (tag terbatas), biarkan sebagai wrapper.

**B4. ImportModal: hanya 2 dari ~12 memakai `ImportWizard`.**

| Gaya | File (baris) | Perlakuan |
|---|---|---|
| `ImportWizard` (target) | `classes` (96), `cbt` (93) | Tetap |
| `WizardModal` mapping | `students` (982), `teachers` (1212)*, `gate` (1133), `health` (930), `leave-permit` (844), `dorms` (751), `extracurricular` (741) | Ekstrak helper (B1/B2). **Tidak** dipaksa ke `ImportWizard` |
| `AppModal` custom | `schedules` (728), `attendance` (423), `attendance/machines` (383), `halaqah` (236) | Ekstrak helper saja |

\* `teachers` memakai AppModal+WizardSteps, bukan WizardModal, tapi memakai helper yang sama.

### C. Migrasi (124 file, ~19.600 baris, 840 KB)

- **Prefiks duplikat:** `0021`, `0073`, `0074`, `0078`, `0079`, **`0093`**, **`0094`** (`0093`/`0094` belum tercatat di revisi 1).
- **Fungsi didefinisikan ulang** (patch berlapis, bukan duplikat untuk dihapus): `check_student` ×8, `wa_settings_status` ×8, `update_wa_settings` ×7, `generate_student_pins` ×6, `scan_attendance_qr` ×3, `nav_badges` ×3, `tracer_summary` ×3, `finalize_report_cards` ×2.
- **Ketergantungan urutan/keamanan** (alasan **tidak** konkatenasi naif): `0111`→`0114` (tutup kebocoran QR secret), `0115`→`0116` (tutup celah GRANT), `0105`→`0106` (ralat tracer), `0096` (perbaikan trigger finalisasi).
- **Tidak ada ledger:** `supabase/config.toml` tidak ada; migrasi dijalankan manual via SQL Editor (`ORDER.md:3`).
- **`supabase/database.sql` BUKAN baseline utuh:** 94 `CREATE TABLE`, **0** policy/function/trigger/RLS. Tidak bisa dipakai sebagai snapshothema.
- **Tracking:** 111 file tracked, 14 untracked (`0102`–`0117` + `_manual_hafalan_note_backfill.sql`).

### D. Dokumentasi usang

- `README.md:28-39` masih menyebut migrasi `0001`→`0008`; `README.md:78` masih menyebut role `pengurus` (sekarang `manager`/RBAC baru).
- `MEMORY.md:1630` mencatat "skip migrasi `Reveal.tsx`" — setelah F1, ganti dengan catatan file dihapus.
- `docs/PLAN-code-cleanup.md` (dokumen ini) sendiri sudah basi di baris orphan (`PublicShell`).

## F1 — Quick win (aman, jalankan dulu) — ✅ SELESAI 2026-12-07

- `[x]` Hapus `src/features/report-cards/components/ClassGrid.tsx`. Cek ulang `grep -rn "ClassGrid" src` = 0 sebelum commit.
- `[x]` Hapus `src/features/public/Reveal.tsx` + CSS `.reveal`/`.reveal-in` di `index.css`. **Jangan** sentuh `PublicShell.tsx`.
- `[x]` Hapus ekspor `useInView`, `useScrollSpy` dari `features/public/hooks.ts`; pertahankan `useCountUp`.
- `[x]` Koreksi `MEMORY.md` ("skip migrasi Reveal") → "sudah dihapus".
- `[ ]` (Opsional, perlu keputusan) `.commandcode/` masih tracked & tidak di-ignore. Belum diubah.
- `[x]` Verifikasi F1: tsc bersih.

## F3 — Konsolidasi helper (prioritas utama revisi)

Gate tsc+lint di tiap langkah.

### F3.1 — `shared/import/parseHelpers.ts` (baru) — ✅ SELESAI

- `[x]` Pindahkan generik: `normHeader`, `matchHeaders`, `columnLetter`, `sampleValues`, `byNaturalOrder`. `matchHeaders` terima `includeLabel` agar teachers/schedules (tanpa label) tetap sama perilakunya.
- `[x]` Konsumen diubah: `dorms`, `extracurricular`, `students`, `health`, `permitValidation`, `teachers/components`, `gate/components`, `schedules/components`.
- `[x]` `autoMatch` fuzzy gate & leave-permit **dipertahankan lokal** (fallback unik, bukan duplikat murni).
- `[x]` 105 test parser hijau tanpa ubah ekspektasi.

### F3.2 — Perluas `shared/import/readFile.ts` — ✅ SEBAGIAN

- `[x]` `downloadCsv` lokal (attendance, leave-permit, students/AlumniImport) diganti `downloadCsvBlob` shared.
- `[ ]` `cellToString`/`readFileToTable` **sengaja tidak** disatukan: gate memuat jam (presisi waktu), lain hanya tanggal; perbedaan terdokumentasi di kode. Perlu keputusan bila mau satu converter injectable.

### F3.3 — `renderTemplate` ke `shared/utils/wa.ts` — ✅ SELESAI

- `[x]` `renderTemplate` ditambah ke `shared/utils/wa.ts`; 9 salinan lokal diganti import.
- `[x]` `students/wa.ts:renderWaMessage` dipertahankan sebagai wrapper.
- `[x]` 10 test `students/wa.test.ts` hijau.

### F3.4 — Dokumentasi pengecualian — ✅ SELESAI

- `[x]` Tercatat di §B4 + `MEMORY.md` (2026-12-07): `students`, `teachers`, `gate`, `health`, `leave-permit`, `dorms`, `extracurricular`, `attendance`, `attendance/machines`, `schedules`, `halaqah` **sengaja custom**; `classes`, `cbt` pakai `ImportWizard`.
- `[x]` FK hint `halaqah/api.ts` tidak disentuh.

## Migrasi — Level 1 (arsip) SELESAI; Level 2 (baseline squash) DITUNDA

**Keputusan:** ambil **Level 1** — file lama diarsipkan, tanpa sentuh DB. Squash
baseline (Level 2) **ditunda** sampai benar-benar perlu bootstrap DB baru dari nol.

**Prinsip: riwayat lama tidak dihapus, hanya diarsipkan.** DB produksi sudah berisi; konkatenasi naif bisa menghidupkan bug yang sudah ditambal.

### Level 1 — ✅ SELESAI 2026-12-07

- `[x]` 125 file migrasi (`0001`–`0117` + `_manual_hafalan_note_backfill.sql` + `ORDER.md`) dipindah ke `supabase/migrations/_archive/` (commit `d5bae8c`, git mendeteksi 100% rename). Tidak ada file dihapus.
- `[x]` 14 file untracked (0102–0117 + backfill) di-commit lebih dulu (`f263b3e`) agar tidak hilang.
- `[x]` `supabase/migrations/README.md` ditambah: aturan anti-rename, penomoran lanjut `0118+`.
- `[x]` `_archive/ORDER.md` diberi banner "ARSIP" + aturan ke depan diperbarui.
- `[x]` `README.md` diperbarui: langkah setup tak lagi menyuruh jalankan `0001→0008`; role `pengurus` → `manager` (RBAC).

### Level 2 — ditunda (butuh `pg_dump`/kredensial DB)

- `[ ]` `pg_dump --schema-only --no-owner "$DB_URL" > supabase/migrations/<timestamp>_baseline.sql` (**tanpa** `--no-privileges` — GRANT bagian keamanan).
- `[ ]` Verifikasi baseline memuat policy/function/trigger/RLS/GRANT, bukan hanya tabel (bandingkan `pg_catalog`).
- `[ ]` Regenerasi `supabase/database.sql` dari dump (dokumen konteks).
- `[ ]` Aktifkan ledger CLI (`config.toml` + `migration repair … applied`), baru alur `supabase db push`.
- `[ ]` Uji baseline ke project Supabase kosong sebelum dipakai.

**Risiko & mitigasi**
- Baseline staging ≠ produksi → `pg_dump` dari **produksi read-only**; cocokkan dengan `_archive/ORDER.md` §"Status migrasi terakhir".
- Jejak patch keamanan → `_archive/` + `ORDER.md` menyimpan urutan (`0111`→`0114`, `0115`→`0116`, `0105`→`0106`).
- V1 memakai port 5173/5199 — tidak tersentuh.

## F4 — Refaktor besar (dicatat, belum dijadwalkan)

- 43 file > 600 baris. Teratas: `attendance/AttendancePage.tsx`, `public/ExamPage.tsx`, `teachers/components/DataTab.tsx`, `teachers/components/ImportModal.tsx`, `students/api.ts`, `report-cards/InputPage.tsx`, `public/CheckPage.tsx`, `public/LandingPage.tsx` (1.147 baris — **bukan** orchestrator 31 baris seperti klaim `MEMORY.md:12`, lihat gotcha workspace-reset).
- Naming: `Presensi*` → `Attendance*`, `PrestasiTab` → `AchievementTab`, `Wali*` → `Guardian*`, `DisiplinPage` → `DisciplinePage`, `raporUtil` → `reportUtil`.
- Hook tanpa JSX `.tsx` → `.ts`.
- `?tab=` non-English → English (`surat-resmi`, `sesi`, `prestasi`, `kelompok`, dll) + `ALIAS_REDIRECTS`.
- "Page" yang sebenarnya tab → `tabs/XTab.tsx` (`AlumniPage`, `ArchivePage`, `LoadPage`, `LegerPage`, `SuspensionPage`, `attendance/machines/AttendancePage`; admin sudah selesai).
- Raw AntD `Modal` sisa: `report-cards/components/TemplateTab.tsx:653`, `leave-permit/components/PermitColumns.tsx:114,123`.

## Verifikasi tiap langkah

```bash
npm run lint
npx tsc -b
npm run test        # baseline vitest; lihat MEMORY.md
npm run build
```

- F1 & F3.3 menyentuh UI: cek 390 px & 768 px di `http://localhost:5174` (dev server milik user — **jangan** `npm run dev` sendiri), `scrollWidth === clientWidth`, 0 console error, modal buka/tutup via Escape.
- F3.1/F3.2: jalankan `importParse.test.ts` (`dorms|extracurricular|students|health|cbt|classes`) + `permitValidation.test.ts`; wajib hijau tanpa perubahan ekspektasi.
- Jangan klaim "lint bersih" tanpa menjalankan perintah.

## Urutan eksekusi

1. **F1** (hapus orphan + koreksi dok) — diff kecil, aman.
2. **F3.1 → F3.2 → F3.3** (gate tsc+lint+test per langkah).
3. **F3.4** (dokumentasi pengecualian).
4. **Migrasi baseline squash** (butuh `pg_dump`/kredensial — bersama user).
5. Update `MEMORY.md` setelah tiap phase signifikan (AGENTS.md aturan 10).

## Decision log dan risiko

- 2026-12-01: 5 keputusan user revisi 1.
- 2026-12-07: Revisi 2. Koreksi `PublicShell` (bukan orphan, dipakai `QuranPage`). Tambah prefiks duplikat `0093`/`0094`. Tegaskan strategi baseline squash + arsip, bukan konkatenasi.
- Risiko migrasi: rename file ter-apply = migrasi terulang. Mitigasi: arsip, bukan rename/hapus; SQL idempoten; baseline dari `pg_dump` produksi.
- Risiko F4: perubahan `?tab=` memutus deep link. Mitigasi: `ALIAS_REDIRECTS`.
- Risiko naming: `Presensi`/`Wali` juga dipakai di nilai DB. Ubah identifier saja; copy ikut `docs/GLOSSARY.md`; jangan rename kolom DB tanpa migrasi.
