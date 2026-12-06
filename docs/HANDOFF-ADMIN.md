# Handoff Brief: Redesign Tab Admin Laporanmu

Dokumen ini untuk melanjutkan pekerjaan di sesi baru. Semua yang ada di sini
sudah diverifikasi lewat `tsc`, test, dan build, kecuali yang ditandai
**BELUM TERVERIFIKASI**.

---

## 1. Baca dulu, sebelum menyentuh apa pun

| File | Isinya |
|---|---|
| `AGENTS.md` | Aturan proyek (wajib). Patuhi, terutama aturan 8 soal penamaan English dan aturan 11/12 soal mobile & arsip. |
| `DESIGN.md` | Arah desain: palet, tipografi, dial **ENERGY 2 / RHYTHM 2 / MOTION 2**, dan bagian **"Bahasa desain area admin (`/admin`)"** di bagian bawah. |
| `MEMORY.md` | Log keputusan. Baca 6 entri terakhir (semua bertanggal 2026-12-03/04); di situ ada semua gotcha. |
| `.opencode/skills/antislop/SKILL.md` + `antislop-layoutmobile/SKILL.md` | Filter wajib untuk kerja UI dan mobile. |

---

## 2. Keadaan sekarang

### Struktur halaman

`/admin` = satu route, **5 tab utama** dengan sub-tab pill. Sumber tunggal:
`src/features/admin/adminTabs.tsx`.

| Grup | Sub-tab | Komponen |
|---|---|---|
| `overview` Ringkasan | overview | `OverviewTab` |
| `users-access` Pengguna & Akses | users, roles, portal | `UsersTab`, `RolesTab`, `PortalAccessTab` |
| `system-automation` Sistem & Otomasi | settings, automation, integrations | `FlagsTab`, `AutomationTab`, `IntegrationsTab` |
| `data-storage` Data & Penyimpanan | database, trash, storage, media | `DatabaseTab`, `TrashTab`, `StorageTab`, `MediaTab` |
| `audit-ai` Audit & AI | insights, audit | `InsightsTab`, `AuditTab` |

`AdminPage.tsx` cuma shell (161 baris): URL memakai key **sub** (`?tab=roles`),
grup dan key legacy Indonesia ditulis ulang sekali via `replace`. Tab bar
dirender `TabBar.tsx` sendiri (bukan AntD `Tabs`, karena `Tabs` menyembunyikan
overflow ke menu "...").

### Empat kontrak yang TIDAK BOLEH rusak

1. **URL `?tab=`** — key lama tetap jalan (`?tab=roles`, `?tab=pengguna`).
2. **`useRbac`** — `visibleGroups(can, apiFlag)` membuang sub tanpa izin; grup tanpa sub ikut hilang.
3. **`useFlag('system.api')`** — menggerbangi sub `integrations`.
4. **`TabActionsContext`** — `useTabActions(active, node)` memportal tombol ke kanan `PageHeader`. `active` harus `true` hanya bila grup **dan** sub aktif, kalau tidak slot aksi bertabrakan.

### Sistem desain (`src/features/admin/ui/`)

| Komponen | Aturan |
|---|---|
| `Panel` | Bingkai 1px, radius 14, **tanpa bayangan**. Header **putih** (tanpa latar), dipisah garis 1px dari isi. `flush` = padding isi 0. |
| `StatChip` (dari `shared/components`) | **Dipakai di 9 tab.** Ikon berwarna + angka + label sebaris. |
| `MetricTile` | Masih dipakai **hanya** di `OverviewTab` (5) dan `InsightsTab` (2). **Disengaja** (ringkasan angka besar). Jangan diubah tanpa alasan. |
| `Badge` | Pil status tenang. `variant="outline"` untuk label netral (modul, kategori). |
| `AdminTokens` | `ConfigProvider` scoped `/admin`. **Satu-satunya tempat** literal warna boleh ada. |

### Status per tab

| Tab | Status | Catatan |
|---|---|---|
| Users | Selesai, disetujui user | `UserPanel` + `UserColumns` + `useUserActions` sudah diekstrak |
| Roles | Selesai, disetujui user | Baris role full-bleed; **tidak punya chip metrik** (hanya badge di header panel) |
| PortalAccess | Selesai, disetujui user | `deviceLabel.ts` + `maskPrefix()` |
| Flags | Selesai (gelombang 1) | Bug pencarian/filter sudah diperbaiki |
| Automation | Selesai (gelombang 1) | Kartu tugas grid 1/2/3 |
| Integrations | Selesai (gelombang 1) | Payload sejajar dengan Log 14/10 |
| Database | Selesai (gelombang 2) | `integrityGroups.ts` menggabungkan 2 pemeriksaan relasi |
| Trash | Selesai (gelombang 1) | "Kosongkan Sampah" + RBAC `trash:purge` |
| Storage | Selesai (gelombang 1) | Grid bucket 1/2/3 |
| Media | Selesai (gelombang 1) | Grid file 2/3/4, folder jadi pill |
| **Insights** | Selesai (gelombang 3) | `MetricTile` → `StatChip`; riwayat punya state memuat/gagal/kosong |
| **Audit** | Selesai (gelombang 3) | Dipecah ke `AuditPanel`/`AuditListMobile`/`AuditDetail`; punya state error, kartu mobile, dan aksi di PageHeader |
| **Overview** | Sudah didesain | `MetricTile` disengaja (5). Em dash dan panah dekoratif sudah dibersihkan |

### Verifikasi terakhir (semua hijau)

```
npx tsc --noEmit -p tsconfig.app.json   OK
npx vitest run src/features/admin       90/90 lulus (12 file)
npx eslint src/features/admin           0 error
npm run build                           sukses
```

Test yang ada: `adminTabs` (13), `AdminPage` (15), `ui` (11), `automation` (9),
`deviceLabel` (7), `integrityGroups` (7), `auditGroups` (6), `BulkRoleModal` (3),
`UserColumns` (3), `AuditDetail` (6), `AuditTab` (5), `OverviewTab` (5).

---

## 3. Yang BELUM selesai

### Prioritas 1: verifikasi visual (belum pernah dilakukan)

**Ini utang terbesar.** Sepanjang proyek, semua diverifikasi lewat
types/test/build/jsdom. **jsdom tidak mengukur layout.** Jadi hal-hal ini
belum pernah dilihat mata manusia:

- Layout 390px dan 768px untuk 13 tab.
- Apakah pill bar dan tab bar benar-benar bisa di-scroll tanpa terpotong.
- Daftar kartu mobile di `DatabaseTab`.
- Grid file `MediaTab` 2/3/4 kolom.
- `scrollWidth === clientWidth` di ponsel.

Server dev sudah jalan di **`localhost:5174`** (lihat `AGENTS.md`). Jangan
jalankan `npm run dev` sendiri. Halaman: `http://localhost:5174/admin`.

Tidak ada kredensial test di repo, jadi profil browser baru akan mendarat di
`/login`. User selama ini menyuplai screenshot. **Minta screenshot** untuk
verifikasi, jangan mengklaim sudah dilihat.

### Prioritas 2: sudah ditutup (2026-12-05)

`InsightsTab` dan `AuditTab` sudah di-redesign dan punya test. Yang **tetap terbuka**
hanya verifikasi visual di atas: keduanya belum pernah dilihat di 390/768px, jadi cacat
layout level layar (mis. tinggi kartu audit, lebar `Segmented` perspektif) masih mungkin
muncul saat screenshot pertama datang.

### Prioritas 3: hal yang sengaja ditunda

- **"Lengkapi →" pada temuan "Santri tanpa NIS"** (mockup Database) — tidak
  dikerjakan karena belum ada rute/filter santri-tanpa-NIS. Tombol tanpa
  tujuan = kontrol mati (R-26). Kalau mau, ini **fitur baru**: filter di
  halaman Santri + tautan silang.
- **Angka di pill sub-tab** (mockup: "Basis Data (12 tabel)") — ditolak user
  karena menghitung Sampah berarti RPC memindai ~20 tabel tiap buka halaman.
- **`SettingsPage.tsx`** (`src/features/settings/`) — halaman **berbeda**
  (Notifikasi + PIN Kas), belum disentuh. User memilih tiga tab admin, bukan
  file ini.

---

## 4. Jebakan yang sudah memakan korban (jangan diulang)

1. **Backtick di dalam blok `<style>` template literal** merusak parsing TSX
   (`TS1005`, 15 error). Terjadi **dua kali** di sesi lalu. Nama kelas/token di
   komentar CSS ditulis TANPA backtick.
2. **Hook di dalam `useMemo`** = hook kondisional → crash runtime
   "Should have a queue". `tsc` dan eslint **tidak bisa** mendeteksinya.
   `UserColumns.test.ts` mengunci ini.
3. **Token tabel AntD ada tiga tingkat.** `cellPaddingInline` tidak berlaku
   untuk `size="small"`; yang dibaca `cellPaddingInlineSM`. Semua tabel admin
   memakai `small`.
4. **`headerIconColor` bukan token publik v6** (`TS2561`). Ikon sorter diatur
   lewat CSS scoped di `AdminTokens`.
5. **`ThemeConfig` tidak mengaktifkan `cssVar`**, jadi `var(--ant-color-*)`
   tidak ada. Panggil `theme.useToken()` di komponennya.
6. **Header `Panel` sengaja putih.** Dulu ada `Panel.heading` (default `true`)
   yang memberi latar `#f8fafc` agar menyatu dengan `thead`. User menolak:
   halaman lain memakai `Card` berheader putih, jadi header admin terlihat
   sebagai bilah abu yang tidak ada padanannya. Prop dan kelas tint sudah
   dihapus. `thead` tabel tetap `#f8fafc` (token global, semua halaman sama).
7. **`align: 'center'` pada kolom non-`ColumnsType<…>`** melebar jadi `string`;
   perlu `as const`.
8. **Em dash** dilarang di prosa. Placeholder nilai kosong `'—'` **boleh**
   (konvensi repo: 97 tempat di 39 file). Toast, label, dan komentar tidak.
9. **`ellipsis: true` di tingkat kolom** memaksa sel satu baris; untuk sel dua
   baris (nama + sub-label) potong teks di dalam sel, bukan lewat config kolom.
10. **Repo ini bisa ditulis proses lain.** Sesi lalu, `report-cards/types.ts`
    dan `students/hooks.ts` berubah di luar kendali (mtime berbeda dari file
    yang kami sentuh). Kalau `tsc` gagal di file yang tidak kamu ubah, cek
    `git diff` dan mtime dulu, jangan "perbaiki" milik orang lain.

---

## 5. Cara kerja yang disukai user

- **Tab per tab**, tidak borongan. User menyebut file, kita kerjakan itu.
- **Screenshot sebagai referensi dan sebagai verifikasi.** User menyuplai
  gambar mockup Stitch; kalau tidak ada, jangan mengarang arah visual.
- **Jangan menyalin mockup buta.** Beberapa elemen di mockup memang salah
  untuk aplikasi ini (kontrol mati, data fiktif, duplikat aksi). Tolak dengan
  alasan, bukan diam-diam.
- **Bahasa balasan: Indonesia.** Copy UI juga Indonesia; nama file/folder/
  komponen/hook/type dan nilai route **English**.
- **Jangan mengklaim terverifikasi visual** kalau hanya lolos test.

---

## 6. Perintah yang berguna

```powershell
# typecheck (lebih cepat dari `tsc -b` saat memeriksa satu area)
npx tsc --noEmit -p tsconfig.app.json

# test admin saja
npx vitest run src/features/admin

# lint admin saja
npx eslint src/features/admin

# build produksi
npm run build
```

Untuk memeriksa hanya file yang kamu ubah, saring keluaran `tsc`:

```powershell
npx tsc --noEmit -p tsconfig.app.json 2>&1 | Select-String -Pattern "admin.tabs"
```

---

## 7. Rencana yang tersimpan

- `~/.commandcode/plans/admin-data-storage-group.md` — rencana grup Data &
  Penyimpanan (sudah **selesai dieksekusi**, simpan sebagai catatan alasan).

---

## 8. Cara memulai sesi baru

1. Baca `AGENTS.md`, lalu file ini, lalu 6 entri terakhir `MEMORY.md`.
2. Jalankan `npx tsc --noEmit -p tsconfig.app.json` dan
   `npx vitest run src/features/admin` untuk memastikan titik awal hijau.
3. Tanya user tab mana berikutnya. **Jangan mulai dari tab lain tanpa diminta.**
4. Sebelum menulis kode UI, tentukan mode antislop (lihat aturan antislop di
   `AGENTS.md`): sesi ini memakai **DURING** atas pilihan eksplisit user.
