# Handoff: Enhanced Master Data — status & sisa pekerjaan

> Ditulis 2026-12-07. Dokumen ini menutup sesi "Enhanced Master Data" agar bisa
> dilanjutkan di sesi baru. Semua yang tertulis berasal dari kode yang benar-benar
> ada di working tree, bukan ingatan. Yang **BELUM ter-commit** ditandai eksplisit.

## ⚠️ Penting sebelum mulai (baca dulu)

Repo `main` **sedang dipakai beberapa proses/agen paralel** pada 2026-12-07
(commit `itzmerzl` dsb). Saat sesi ini berakhir:

- Perubahan Master Data **BELUM ter-commit** — ada di working tree, bercampur
  dengan WIP paralel lain (`attendance/settings`, `extras`, `halaqah`,
  `report-cards`, `quran`, dsb) yang **bukan** milik pekerjaan ini.
- `git add` dari sesi ini berulang kali tersapu staging proses lain. **Jangan
  `git add .` / `git commit -a`** di sini — akan mencampur puluhan file asing.
- Sebelum commit, **tunggu proses lain berhenti** (cek `git log -1`, `git status`,
  `.git/index.lock`). Lalu stage file Master Data **satu per satu dengan path eksplisit**.
- `tsc --noEmit -p tsconfig.app.json` **bersih** pada akhir sesi (working tree utuh
  & compilable). Verifikasi ulang sebelum commit.

## Yang SUDAH dikerjakan (perubahan di working tree, belum commit)

### Pegawai (`src/features/teachers/`)
- **Kategori pegawai dibaca dari DB** (`employee_categories`, migrasi 0110) via
  `useEmployeeCategories()` — bukan hardcode. Fallback tampilan:
  `EMPLOYEE_CATEGORY_FALLBACK`.
- **Pengelolaan kategori lewat `CategoryManagerModal`** (baru) — modal "Kelola
  kategori" dibuka dari dropdown *Jenis Pegawai* di `TeacherForm`. **BUKAN tab
  terpisah** (tab `CategoriesTab` + `CategoryModal` sudah dihapus; `teachers/tabs/`
  kini hanya `HomeroomTab.tsx`).
- **Filter + kolom + chip + export kategori** di `DataTab`/`export`/`ColumnSettings`
  (`teacherView.ts` dapat param `kategori`).
- **Field tulis-saja kini tampil**: `employee_category`, `religion`,
  `marital_status`, `rfid_no`, `ktp_address` di `TeacherDrawer` + kolom export +
  preset kepegawaian.

### Tahun Akademik (`src/features/academic-years/`)
- **Bug diperbaiki**: `YearsPage` dulu `useUrlTab('years')` tanpa `keys` → `?tab=foo`
  merender panel kosong. Kini pakai `keys`.
- `description`/`notes` bisa diisi (form) & dikirim (api), tampil di tabel;
  tooltip tanggal kunci (`locked_at`).

### Santri (`src/features/students/`)
- Wali: `nik` + `birth_year` bisa diisi (`StudentForm`) & tampil (`DetailInfoTab`);
  `address` wali tampil di `DetailInfoTab` + kolom `WaliTab`
  (`GuardianFamilyRow` menyeleksi `address`).

### Dokumentasi
- `MEMORY.md` sudah punya entri 2026-12-07 "Enhanced Master Data".

## File yang HARUS di-commit untuk pekerjaan ini (path eksplisit)

```
src/features/teachers/TeachersPage.tsx
src/features/teachers/api.ts
src/features/teachers/hooks.ts
src/features/teachers/types.ts
src/features/teachers/teacherView.ts
src/features/teachers/components/DataTab.tsx
src/features/teachers/components/TeacherDrawer.tsx
src/features/teachers/components/TeacherForm.tsx
src/features/teachers/components/ExportModal.tsx
src/features/teachers/components/ColumnSettings.tsx
src/features/teachers/components/CategoryManagerModal.tsx   (baru)
src/features/teachers/tabs/HomeroomTab.tsx                  (untracked, WIP paralel — cek dulu)
src/features/academic-years/YearsPage.tsx
src/features/academic-years/api.ts
src/features/academic-years/components/YearForm.tsx
src/features/academic-years/tabs/YearsTab.tsx
src/features/academic-years/types.ts
src/features/students/api.ts
src/features/students/components/StudentForm.tsx
src/features/students/components/DetailInfoTab.tsx
src/features/students/tabs/WaliTab.tsx
MEMORY.md
```

> ⚠️ `TeachersPage.tsx` di working tree **berisi WIP paralel** (HomeroomTab + rename
> "Pegawai"). HEAD ter-commit masih versi lama (3 tab, "Guru"). Jangan commit
> `TeachersPage` tanpa `HomeroomTab.tsx`, atau build pecah. Keputusan: tunggu proses
> paralel menstabilkan rename, lalu commit keduanya bersama.

## Sisa pekerjaan (Fase C — SELESAI 2026-12-07)

Semua item di bawah sudah dikerjakan di working tree (belum di-commit):

- ✅ `src/features/classes/tabs/ProgramsTab.tsx`: kini tab data penuh — search
  (debounce), filter status, sort, `useTablePagination`, seleksi massal,
  ActionBar (Ekspor / Aktifkan / Nonaktifkan), lima state, dan kartu mobile lewat
  `shared/components/CardList`. Filter/sort diekstrak ke
  `classes/programView.ts` + `classes/programView.test.ts` (4 test).
  Wrapper ekspor: `classes/components/ProgramExport.tsx`. Bulk aktif/nonaktif:
  `setProgramsActive` (`classes/api.ts`) + `useSetProgramsActive` (`classes/hooks.ts`).
- ✅ `admin/trash.ts` + `admin/api.ts`: `programs` sudah masuk `TRASH_TABLES`
  ("Program Kelas Khusus") sehingga soft delete bisa dipulihkan dari Sampah.
  **Tidak** ditambahkan ke `TABLE_CONFIG`/`table-stats` (statistik Admin) dan
  tanpa migrasi — RPC `admin_trash_items` sudah generik. Restore bisa ditolak
  `23505` bila nama sudah dipakai program aktif lain.
- ✅ `subjects`: **utang teknis dicatat saja** (lihat `MEMORY.md` 2026-12-07).
  `curriculum_cps.subject` masih teks bebas, bukan FK ke `subjects.id`; dedup
  hanya via `assertNoDuplicateCp(subject, phase)`. Tidak diubah tanpa migrasi
  `subject_id` + backfill.

**Ikut berubah**: `ClassesPage` menyembunyikan menu `⋯` (ekspor/impor kelas) dan
tombol "Tambah Kelas" saat `tab !== 'active'`. `ClassesPage` kini memasang
`TabActionsContext.Provider` + host `extra` di `PageHeader`; **aksi tab Program
(refresh, shortcut, Tambah Program) pindah ke header** lewat `useTabActions`
(`UI-PATTERN.md` §4), tidak lagi di toolbar filter. Copy konfirmasi hapus program
dikoreksi karena `deleteProgram` memakai soft delete, bukan `on delete set null`.

**Verifikasi Fase C**: `tsc --noEmit -p tsconfig.app.json` bersih, eslint file
tersentuh bersih, `vitest run src/features/classes/programView.test.ts` 4/4 hijau.

**Bonus (global)**: kolom tabel yang sedang di-sort dulu berlatar lebih gelap
(`headerSortActiveBg`/`bodySortBg` default `colorFillAlter`). Di
`core/providers.tsx` + `admin/ui/AdminTokens.tsx` header disamakan `#f8fafc` dan
sel terurut jadi putih, sehingga kolom aktif tidak "beda sendiri" di semua tabel.

## Verifikasi

```bash
npx tsc --noEmit -p tsconfig.app.json          # harus 0 error
npx eslint <file yang disentuh>
npx vitest run src/features/teachers src/features/academic-years src/features/students
```

Terakhir dicek: tsc bersih; 121 test (students/teachers/academic-years) hijau.
UI manual: `http://localhost:5174/teachers` (dropdown Jenis Pegawai → "Kelola
kategori"), `/academic-years?tab=foo` (fallback ke years), `/students` (form wali).
