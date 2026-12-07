# Laporanmu V2

Sistem Manajemen Perilaku Siswa (platform pesantren/sekolah) — rebuild dari Laporanmu V1 dengan UI yang konsisten (Ant Design v6) dan skema Supabase yang rapi sebagai source of truth di repo ini.

## Teknologi

- React 19 + TypeScript (strict) + Vite
- Ant Design v6 (`@ant-design/icons`)
- TanStack Query v5 (server state)
- Supabase (auth + database + RLS)
- react-router-dom v7

## Persiapan

1. Install dependencies:

   ```bash
   npm install
   ```

2. Salin `.env.example` menjadi `.env.local`, lalu isi kredensial project Supabase:

   ```bash
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon-public-key>
   ```

3. Skema database sudah diterapkan ke project produksi. Folder
   `supabase/migrations/` kini **hanya berisi migrasi baru** (`0118+`); seluruh
   riwayat `0001`–`0117` diarsipkan di `supabase/migrations/_archive/`
   (lihat `_archive/ORDER.md` untuk urutan kanonik).

   Untuk project baru dari nol: bangun skema dari backup/`pg_dump` database
   produksi, **bukan** dengan menjalankan ulang file arsip satu per satu —
   banyak migrasi saling menambal (mis. `0114` menutup kebocoran `0111`) dan
   urutan wajib dijaga. Jangan me-rename file migrasi yang sudah ter-apply:
   Supabase melacak migrasi berdasarkan nama file.

   Migrasi baru ditulis di `supabase/migrations/` dengan nomor lanjut `0118_…`,
   lalu dijalankan manual lewat Supabase SQL Editor (proyek ini tidak memakai
   `supabase db push` karena sebagian migrasi lama diterapkan manual).

4. Buat user di Supabase Auth (Email provider). User baru otomatis dapat role `pending`. Promosikan akunmu:

   ```sql
   update profiles set role = 'developer' where email = 'emailmu@contoh.com';
   ```

## Menjalankan

```bash
npm run dev      # dev server
npm run build    # typecheck + production build
npm run lint     # eslint
npm run preview  # preview hasil build
```

## Struktur

```
src/
├── core/            # router, providers (QueryClient + antd theme), entry
├── layouts/         # MainLayout (Sider + Drawer mobile + Header)
├── lib/             # supabase client
├── shared/
│   ├── components/  # PageHeader, ProtectedRoute
│   ├── constants/   # navItems (sidebar)
│   └── hooks/       # useProfile, usePermissions
└── features/        # pola per fitur: types.ts / api.ts / hooks.ts / XPage.tsx / components/XForm.tsx
    ├── academic-years/  classes/  dorms/  students/  teachers/
    ├── auth/        dashboard/
    ├── behavior/    # poin santri (aturan + catatan)
    └── gate/        # log keluar-masuk
```

## Konvensi

- Semua tulisan UI berbahasa Indonesia; notifikasi via `App.useApp().message`.
- Server state hanya lewat TanStack Query (queryKey `['<fitur>', filters]`); tulis via `useMutation` + `invalidateQueries`.
- Akses berbasis RBAC: role `developer|admin` (semua permission), `manager` (CRUD modul operasional); daftar permission & default per role di `src/shared/rbac/permissions.ts`, ditegakkan UI (`useRbac()`) dan database (RLS + `has_any_role`).
- Master data memakai soft delete (`deleted_at`); kode unik (registration_code, nbm) hanya terkunci untuk baris aktif.
- `gate_logs` bersifat immutable (tanpa edit/hapus).

## Catatan migrasi dari V1

- Proyek legacy `Laporanmu/` hanya jadi referensi dan tidak boleh dimodifikasi.
- Kolom `dorms` kini resmi bernama `name` (bukan `building`), gender asrama memakai nilai `putra|putri|campur`.
- i18n (id/en/ar) tidak dibawa ke V2 — fokus Bahasa Indonesia.
