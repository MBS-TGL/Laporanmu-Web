# Laporanmu-Web — Catatan untuk Agent

## Dev server
- **Selalu gunakan `localhost:5174` untuk proyek ini.** Server dev sudah berjalan di port tersebut (dimiliki user).
- Jangan menjalankan `npm run dev` sendiri kecuali port 5174 mati dan user memintanya.
- Port 5173 & 5199 dipakai proyek Laporanmu **versi lama (V1)** — jangan tertukar.
- Verifikasi visual/fitur: arahkan browser ke `http://localhost:5174`.

## Konteks proyek
- React 19 + Vite + AntD v6 + Supabase + TanStack Query, tanpa Tailwind (inline style + `src/index.css`).
- Library animasi: **`motion`** (`motion/react`) — primitif di `src/shared/motion.ts`; `MotionConfig reducedMotion="user"` sudah dibungkus di `core/providers.tsx`. Dial & aturan: `DESIGN.md` §Motion (ENERGY 2 / RHYTHM 2 / MOTION 2). Jangan loop `infinite`; jangan animasikan interior AntD.
- Halaman publik: `/` (landing), `/check`, `/verify`, `/suspension/:token`, `/login` — shell bersama di `src/features/public/PublicShell.tsx`, kartu portal di `PortalCard.tsx`.
- Semua copy UI berbahasa Indonesia.

## Peta arsitektur
```
src/
  core/            router.tsx (semua route + ALIAS_REDIRECTS), providers.tsx (MotionConfig), queryClient.ts
  layouts/         MainLayout, Sidebar, Topbar, ChatAssistant
  features/        <domain>/{XPage.tsx, api.ts, hooks.ts, types.ts, components/, tabs?}
  shared/          motion.ts     — primitif animasi (EASE, route/shell/bulk/rail)
                   components/   — AppModal, PageHeader, StatChip, FilterChips, ActionBar,
                                StatusTag, StudentSelect, SectionDivider, ShortcutsModal,
                                MaintenanceGate (route transition), ...
                   hooks/       — useUrlTab, useProfile, useFeatureFlags, useDebounce, useShortcuts
                   api/         — crud.ts (softDelete, softDeleteMany)
                   import/      — ImportWizard + readFile (impor Excel/CSV)
                   export/      — ExportModal + downloadXlsx
                   scan/        — ScanModal + useQrScanner (kamera QR)
                   constants/   — navItems.tsx (satu-satunya sumber menu sidebar)
                   utils/       — csv.ts, auditLogger.ts, imageCompress.ts, tableSort.ts
  lib/             supabase.ts (client)
```

## Aturan wajib (singkat)
1. **Page baru WAJIB ikut playbook `SKILLS.md`** di root — jangan mengarang pola sendiri. Untuk kerja UI, lanjut ke `docs/UI-PATTERN.md` (aturan 13).
2. Halaman besar multi-fungsi = **1 route + Tabs `?tab=`** (pola `useUrlTab`, contoh: `/students?tab=alumni`). JANGAN pecah jadi beberapa route terpisah untuk fungsi se-domain.
3. Detail entity = **Drawer** (`XDetailDrawer`), bukan route terpisah.
4. Pakai shared primitives: AppModal (bukan Modal mentah), PageHeader, StatChip, FilterChips, ActionBar, StatusTag, ImportWizard, ExportModal, ScanModal, `softDelete()`.
5. Soft delete via `deleted_at` — jangan pernah hard delete data operasional.
6. Mutasi react-query harus `invalidateQueries` pada key terkait (+ `['dashboard']` bila memengaruhi ringkasan), dan aksi tulis penting dicatat via `logAudit`.
7. File page jaga tetap ramping (< ±600 baris): ekstrak modal/drawer/section ke `components/`.
8. **Penamaan maksimal 2 kata**. Komponen, file/folder, dan type pakai **PascalCase** (`ImportModal`, `StudentsPage`); fungsi/hook/variabel pakai **camelCase** (`useUrlTab`, `createActivity`; untuk hook nama file ikut nama hook-nya: `useUrlTab.ts`). Suffix type tetap: `Page`, `Form`, `Modal`, `Drawer`, `Tab`, `Icon`. Prefix domain di-drop bila folder feature sudah memberi konteks (`gate/components/ExportModal`, bukan `GateExportModal`). Dua modal serumpun dalam satu feature dibedakan entity: `AlumniImport`, `ArchiveExport`. Parser murni = `importParse.ts` di folder feature masing-masing. **Nama file/folder/komponen/hook/type & nilai route (`/finance`, `?tab=obligations`) wajib English** — copy UI tetap Indonesia, kecuali: (a) istilah domain pesantren tanpa padanan English (`tahfidz`, `halaqah`, `setoran`), (b) nilai yang tersimpan di DB (permission key `keuangan:read`, flag `module.ekskul`, tabel/kolom `ekskul_attendance.ekskul_id`) — jangan direname tanpa migrasi.
9. Keunikan nama komponen berlaku **per folder**, bukan global: dua `ImportModal` di folder feature berbeda sah (folder = konteks). Dilarang ada dua nama sama di SATU file/import — kalau perlu, pakai alias import (`ExportModal as SharedExportModal`).
10. Setelah perubahan signifikan (refactor, pola baru, gotcha baru), **update `MEMORY.md`**.
11. **Mobile view wajib ikut `antislop-layoutmobile`** (`.opencode/skills/antislop-layoutmobile/SKILL.md`). Layout desktop tidak boleh dipaksakan ke mobile: ukuran, grid, navigasi, dan modal harus punya state mobile sendiri. Verifikasi minimal 390px dan 768px sebelum selesai.
12. **Arsip adalah kewajiban, bukan fitur opsional.** Setiap tabel baru yang terikat waktu wajib punya `academic_year_id`, backfill dari tanggal, index, dan trigger `guard_year`/`guard_year_month`. Setiap tabel operasional juga wajib `entity_id` dan policy restrictive `entity_scope`; header entity divalidasi lewat `entity_members`. Data historis wajib membaca `student_enrollments` atau snapshot `class_id`, **bukan** `students.class_id`. Rapor final dan tahun terkunci bersifat read-only di DB. Checklist lengkap dan verifikasi SQL: `docs/ARCHIVE.md`.
13. **Untuk kerja UI, baca `docs/UI-PATTERN.md` SEBELUM menulis komponen.** Dokumen itu memuat pola resmi halaman data: shell bertab (judul di atas tab bar, aksi lewat `useTabActions`), skala tipografi, token warna, header/tabel/chip/badge, kartu mobile, `ActionBar`, lima state wajib, URL & aksesibilitas, dan checklist halaman baru. Acuannya `StudentsPage` beserta tab-tabnya. Jangan mengarang pola visual sendiri selama dokumen itu sudah mengatur. Urutan baca kerja UI: `DESIGN.md` (arah) → `docs/UI-PATTERN.md` (struktur & nilai) → `docs/GLOSSARY.md` (istilah) → skill `antislop` (filter).

## Referensi
- `SKILLS.md` — playbook + snippet siap-copy untuk tugas umum.
- `docs/UI-PATTERN.md` — **pola UI resmi halaman data** (dibaca wajib sebelum kerja UI, lihat aturan 13).
- `docs/ARCHIVE.md` — kontrak arsip per tahun ajaran (wajib dibaca sebelum menambah tabel atau fitur berperiode).
- `docs/VERIFY-MULTITENANT.md` — cara menguji isolasi entity, finalisasi, dan kunci tahun di staging.
- `docs/VERIFY-RBAC.md` — rollout matriks izin (migrasi `0120`): urutan jalankan, verifikasi `supabase/tests/rbac_matrix.sql`, flag `rbac.enforce_db`, dan batasan yang diketahui. **Baca sebelum menyentuh `src/shared/rbac/`, tab Peran, atau policy RLS.**
- `MEMORY.md` — log keputusan, gotcha, utang teknis. Baca dulu sebelum kerja besar.
- `docs/HANDOFF-ADMIN.md` — brief lanjutan redesign tab admin: struktur 5 grup, empat kontrak yang tidak boleh rusak, status per tab, dan jebakan yang sudah memakan korban. **Baca dulu** sebelum menyentuh `src/features/admin/`.
- `docs/HANDOFF-SIDEBAR.md` — brief lanjutan sidebar: sumber tunggal `navItems.tsx`, 36 item / 7 badge, lima kontrak yang tidak boleh rusak (`matchesLocation`, ikon unik per grup, key badge), yang sengaja tidak dibangun (mode sub-app, LMS, badge utang data), dan kandidat berikutnya dari PRD §12. **Baca dulu** sebelum menambah/mengubah menu.
- `docs/HANDOFF-MASTERDATA.md` — brief lanjutan 7 KAIH, Rekap Prestasi, Pegawai, Presensi QR, dan kerangka biometrik: status migrasi `0108`–`0117`, aturan **guru menang** pada sinkronisasi scan, gotcha (portal aksi, embed FK ganda, header tabel, GRANT vs RLS), dan daftar yang **belum terverifikasi**. **Baca dulu** sebelum menyentuh `src/features/{extras,attendance/settings,teachers}` atau migrasi presensi.
- `DESIGN.md` — arah desain (identitas, palet, tipografi, dial motion). **Untuk kerja UI: baca `DESIGN.md` dulu untuk arah, lalu skill `antislop` sebagai filter.**
- `docs/GLOSSARY.md` — istilah baku UI (Santri, Rapor, Absensi, dan seterusnya). Wajib dipakai sebelum menulis label, judul, atau copy baru.
- `docs/PRD-Sidikmu-Replacement.md` — PRD penggantian sistem lama.

<!-- antislop:start -->
## antislop
For UI, copy, people, mobile layout, or code comments work, read these installed skill files directly (use these paths even if a same-named global skill exists):
- Core filter, always on: `antislop`: `.opencode/skills/antislop/SKILL.md`
- UI / visual: `antislop-ui`: `.opencode/skills/antislop-ui/SKILL.md`
- Copy & text: `antislop-copywriting`: `.opencode/skills/antislop-copywriting/SKILL.md`
- People: `antislop-human`: `.opencode/skills/antislop-human/SKILL.md`
- Mobile / responsive: `antislop-layoutmobile`: `.opencode/skills/antislop-layoutmobile/SKILL.md`
- Code comments: `antislop-code`: `.opencode/skills/antislop-code/SKILL.md`
Before starting, follow the core's "Two Usage Modes" section in strict order: explicit session instruction first, then global preference, then ask. A session instruction always wins. For a resolved mode, say `antislop active: <mode> (session override).` or `antislop active: <mode> (global preference).` once before presenting findings or making edits, using the actual mode and source. Acknowledging the user's request without naming the source does not replace this notice.
Only an explicit choice of antislop during or after selects a session mode. A request to review, audit, or avoid file edits does not select a mode; read the global preference in that case. Another skill's mode does not select antislop's mode.
If the mode is unresolved, ask during/after and end the response; wait for the answer before any UI review, planning, or concept. For read-only tasks, put the active-mode notice only at the start of the final answer, never in progress messages. For editing tasks, announce before the first edit and omit it from the final answer.
To update antislop later: `npx antislop-ai --update`, or run `npx antislop-ai` and pick Overwrite them.
<!-- antislop:end -->
