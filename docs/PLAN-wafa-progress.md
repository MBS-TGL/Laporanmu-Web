# PLAN: Riwayat Ujian Wafa (`wafa_progress`) - Tindak Lanjut 0077

> Status dokumen: 2026-11-29. Migrasi `0077_wafa_progress.sql` **sudah dijalankan** di DB produksi.
> Fokus dokumen: menyelesaikan sisa pekerjaan riwayat Wafa (kebenaran data + operasional admin), lalu item "Ditunda" dari 2026-11-26.
> Prioritas: **P0** bug nyata, **P1** penting, **P2** fitur lanjutan, **P3** utang teknis.
> Tanda: `[ ]` belum, `[~]` sedang, `[x]` selesai.

## Status awal

| Bagian | Kondisi |
|---|---|
| Tabel `wafa_progress` | `[x]` ada di DB (migrasi 0077 dijalankan user) |
| Kolom + urutan yang dipakai klien | `[x]` terverifikasi lewat REST: 8 kolom, `order=exam_date.desc,created_at.desc` diterima |
| RLS | `[x]` aktif (anon `200 []`, bukan 404 / bocor baris) |
| Jalur tulis (`is_staff_writer`) | `[ ]` belum diuji dengan sesi user. Perlu satu kali "Catat Ujian" + "Hapus" manual |
| Semantik tingkat (`students.wafa_level`) | `[x]` selesai 2026-11-29, lihat P0-1 |
| Terdaftar di admin (stats + sampah) | `[~]` frontend + migrasi 0078 selesai; menunggu user menjalankan 0078, lihat P0-2 |

Bukti terverifikasi (dapat diulang):

```
GET /rest/v1/wafa_progress?select=id,student_id,level,exam_date,notes,created_at,updated_at,deleted_at&limit=1
-> 200 []
GET /rest/v1/wafa_progress?select=id&order=exam_date.desc,created_at.desc&limit=1
-> 200 []
```

`200 []` untuk kunci anon adalah tanda RLS menyala: tabel ditemukan, tetapi tidak ada baris yang boleh dibaca anon. Tabel tidak ada akan membalas PGRST205.

## P0-1: Tingkat = pencapaian tertinggi, bukan ujian bertanggal terakhir

**Masalah.** `syncWafaLevel` (`src/features/students/api.ts:1235`) mengambil baris pertama hasil `fetchWafaProgress`, yang diurutkan `exam_date desc` (`api.ts:1224`). Artinya tingkat santri mengikuti **tanggal ujian**, bukan **pencapaian**.

Kasus nyata: santri sudah `wafa_5` pada 1 Nov. Musyrif mencatat remedial `wafa_4` bertanggal 20 Nov. Badge di tab Kelompok, `MemberDrawer`, dan `PrestasiTab` turun menjadi Wafa 4, padahal santri sudah lulus Wafa 5. Ini juga membuat Munaqosyah (`gharib`) bisa hilang hanya karena satu baris remedial yang tanggalnya lebih baru.

**Keputusan.** Tingkat = level dengan indeks tertinggi di `WAFA_LEVEL_ORDER` (satu sumber label di `students/types.ts`). Cap waktu = `created_at` terbaru di antara baris yang mencapai level itu, karena kolom itu timestamptz nyata sehingga bebas pergeseran zona waktu (jangan pakai `exam_date` untuk cap waktu).

Konsekuensi yang diterima: remedial tingkat rendah tidak menurunkan badge. Koreksi data salah tetap lewat tombol hapus baris, lalu tingkat dihitung ulang. Tidak perlu backfill karena belum ada satu baris pun di tabel.

**Kerja.**

- `[x]` Baru `src/features/students/wafaLevel.ts` (modul murni, pola `memberRoles.ts` / `bookGrid.ts`):
  ```ts
  export function latestWafaLevel(
    rows: Pick<WafaProgress, 'level' | 'created_at'>[],
  ): { level: WafaLevel; at: string | null } | null
  ```
  Aturan: abaikan level di luar `WAFA_LEVEL_ORDER`; tidak bergantung urutan input; `[]` -> `null`.
- `[x]` Baru `src/features/students/wafaLevel.test.ts`, 5 kasus:
  1. `[]` -> `null`
  2. satu baris -> level dan `at` baris itu
  3. `wafa_5` (1 Nov) + `wafa_4` (20 Nov) -> `wafa_5`, `at` milik `wafa_5`
  4. dua baris `gharib` -> `at` = `created_at` terbaru
  5. level tak dikenal -> dilewati
- `[x]` `syncWafaLevel` memakai helper; `wafa_level_updated_at: point?.at ?? null`; komentar diganti satu baris alasan "tertinggi", bukan "terbaru".

## P0-2: `wafa_progress` belum terdaftar di admin

**Masalah.** Tabel ini soft delete, tetapi tidak ada di registry admin, sehingga baris yang dihapus lewat tab Wafa **tidak bisa dipulihkan dari UI** dan hilang dari pandangan.

| Lokasi | Kondisi |
|---|---|
| `src/features/admin/api.ts:213` `TABLE_CONFIG` (berakhir `:258` `graduation_checks`) | tidak ada `wafa_progress` -> label audit jatuh ke nama mentah, tidak muncul di DatabasePage |
| `src/features/admin/trash.ts:23` `TRASH_TABLES` | tidak ada -> tidak muncul di Tempat Sampah |
| `admin_trash_items` (`supabase/migrations/0062_admin_system.sql:240`) | generik, cabang `else` (`to_jsonb`) sudah menangani tabel apa pun. **Tidak wajib diubah**, hanya untuk judul yang enak dibaca |
| `admin_table_stats` (`0062:85`, daftar `values` hardcoded `0062:99-142`) | **tidak** generik. Menambah `TABLE_CONFIG` saja akan menampilkan total `0` |
| Grant RPC (`0066:463-470`) | `revoke ... from public, anon` + `grant ... to authenticated`. `create or replace` mempertahankan ACL, grant tidak perlu diubah |

**Kerja.**

- `[x]` `src/features/admin/api.ts`: tambah `{ key: 'wafa_progress', label: 'Riwayat Wafa', softDelete: true }` sesudah `tahfidz_records` (`:230`). Ini sekaligus memberi label audit karena `TABLE_LABELS` menyusun dari `TABLE_CONFIG` + extra.
- `[x]` `src/features/admin/trash.ts`: tambah entri sesudah `tahfidz_records`, `select: 'level, exam_date, students(name)'`, judul `"Budi · Wafa 5 · 12 Nov 2026"` memakai `WAFA_LEVEL_LABEL` dari `../students/types` + `dayjs`.
- `[x]` Baru `supabase/migrations/0078_admin_wafa.sql`, dua fungsi `create or replace`, isi disalin utuh dari `0062` lalu ditambah:
  - `admin_table_stats()`: satu baris `('wafa_progress', true)`.
  - `admin_trash_items(p_tables text[])`: cabang `elsif t = 'wafa_progress'` (pola sama dengan `tahfidz_records`, join `public.students` untuk `name`). Cabang `else` dibiarkan.
  - Sertakan `revoke`/`grant` identik `0066:463-470` sebagai jaring pengaman idempoten.

Verifikasi terhadap naskah asli: `diff` blok fungsi di 0078 vs 0062 menghasilkan **tambahan satu baris** (stats) dan **satu cabang 9 baris** (trash), tidak ada perubahan lain.

**Catatan:** migrasi `0078` dijalankan manual oleh user (SQL editor), sama seperti `0077`. Sampai itu terjadi, DatabasePage menampilkan `0` untuk Riwayat Wafa dan judul sampah berisi level + tanggal tanpa nama santri.

## P1: Rekap "Belum Ujian Wafa"

Item "Ditunda" dari 2026-11-26 (`MEMORY.md:62`). Bahan sudah ada: `students.wafa_level` (nullable) + `wafa_progress.exam_date`.

**Keputusan user (2026-11-29):** filter + chip di daftar Santri, definisi **santri aktif dengan `wafa_level` kosong**. Tidak memakai jendela N bulan, jadi **tanpa migrasi baru**.

Alasan tidak memakai N bulan: daftar Santri mengambil 1.000 baris sekali lalu memfilter di memori (`useStudentPageState`). Agregat "tidak ada ujian dalam N bulan" butuh kolom turunan + migrasi, sedangkan tabel riwayat masih kosong dan yang diminta adalah daftar per santri. Kalau nanti diputuskan pakai N, jalannya tetap: tambah `last_wafa_exam_at` di `students`, diisi `syncWafaLevel`, lalu ganti predikatnya.

**Kerja (selesai):**

- `[x]` `types.ts`: `WafaMode = 'unexamined'`, `WAFA_OPTIONS` (satu sumber label, ikut `WAFA_LEVEL_LABEL`), dan `wafaMode?: WafaMode` di `StudentFilters`.
- `[x]` `filterStudents.ts`: predikat `if (f.wafaMode === 'unexamined' && s.wafa_level) return false`. File ini satu sumber pencocokan untuk tabel dan ekspor, jadi "Hasil filter" ikut konsisten. `filterStudents.test.ts` baru: 3 tes (santri tanpa tingkat lolos, filter mati tidak menyaring, alumni tetap terkeluar).
- `[x]` `useStudentPageState.ts`: state `wafaMode`/`setWafaMode`, `noWafaCount` dari `allStudents` dengan `status === 'active'` (pola `noPinCount`), argumen `matchesStudentList`, `advFilterCount`, chip yang bisa dilepas, dan `resetPage`.
- `[x]` `ActiveTab.tsx`: Select "Status Wafa" di panel Lainnya. `WAFA_OPTIONS` sengaja tidak diekspor dari sini karena itu menambah error `react-refresh` baru; label tinggal di `types.ts`.
- `[x]` `StudentsPage.tsx`: `toggleWafa`, `clearAllFilters`, dan wiring props.
- `[x]` `StatsRow.tsx`: StatChip **Belum Ujian Wafa** dengan angka nyata (`noWafaCount`), klik = aktifkan filter, `active` mengikuti `wafaMode`.

`noWafaCount` menghitung santri aktif dari seluruh data yang dimuat, sedangkan filter bekerja pada kombinasi filter aktif lain (status, kelas, dan sebagainya). Ini menyamakan perilaku dengan chip "Tanpa PIN" yang sudah ada.

## P2: Kandidat Munaqosyah otomatis

`MemberDrawer.tsx:45` masih menulis petunjuk manual: "Santri yang sudah lulus Munaqosyah Wafa". Riwayat kini bisa menjawabnya: baris `gharib` adalah bukti lulus.

**Keputusan:** **sinyal, bukan penetapan.** Tandai kandidat di bagian Munaqosyah, biarkan musyrif menekan tombolnya. Mengubah peran otomatis akan mencampur data riwayat dengan keputusan kelembagaan, dan `halaqah_members.role` tidak punya kolom alasan.

**Kerja (selesai):**

- `[x]` `halaqah/wafaCandidates.ts` (murni, 3 tes): `findWafaCandidates(members)` memilih anggota dengan `students.wafa_level === 'gharib'` dan perannya bukan `munaqosyah`. Tidak ada query baru: `fetchHalaqah` sudah meng-embed `wafa_level`, dan kolom itu disinkronkan dari `wafa_progress` oleh `syncWafaLevel`.
- `[x]` `MemberDrawer.tsx`: daftar nama kandidat tampil sebagai teks di bawah pemilih Munaqosyah. Sengaja bukan tombol/tag klik: peran tetap keputusan manusia, dan tidak ada target sentuh baru di ponsel.

Batas yang disadari: sinyal hanya melihat anggota kelompok ini. Santri Gharib yang belum bergabung tidak muncul di sini; mereka tetap bisa dicari di `StudentMultiSelect`.

## P3: Utang teknis terkait (selesai)

- `[x]` Folder `students` kini **0 error / 0 warning** (dulu 11/17). Ekspor non-komponen dipindah ke `tabs/StudentOptions.ts`, `tabs/StudentShortcuts.tsx`, `tabs/AlumniShortcuts.tsx`; `ActiveTab` dan `AlumniTab` tinggal mengekspor komponen. `useStudentPageState`, `StudentsPage`, `ArchivePage`, `PromotePage` mendapat deps yang hilang; `GatewayModal` dan `DetailDrawer` memakai pola *adjust state during render*; `AlumniPage` turunan set kosong alih-alih `setState` di effect.
- `[x]` `DetailDrawer.tsx` **533 baris** (dulu 595). `LabelPopover` diekstrak ke `components/LabelPopover.tsx` (70 baris).
- `[x]` `DetailWafaTab`: `List` tidak lagi berkedip jadi spinner saat hapus; `loading` dipasang per tombol yang sedang dihapus. Saat level sudah `gharib`, tombol berubah jadi "Catat Ujian Ulang" dan subtitle modal menjelaskan bahwa ujian ulang tidak menurunkan tingkat.

**Gotcha baru:** `react-hooks/refs` menolak ref yang dilewatkan ke fungsi biasa, termasuk lewat closure `() => ref.current.focus()` yang dibungkus `useCallback`. Solusinya: shortcut "Fokus ke search" dirakit **inline di halaman** lalu dikirim langsung ke hook `useShortcuts` (ArchivePage sudah memakai pola ini)
, bukan dimasukkan ke pabrik `studentShortcuts` / `alumniShortcuts`.

## Checklist verifikasi

1. `[x]` `npx tsc --noEmit -p tsconfig.app.json` -> bersih
2. `[x]` `npx eslint src/features/students/wafaLevel.ts src/features/students/wafaLevel.test.ts src/features/students/api.ts src/features/admin/api.ts src/features/admin/trash.ts --max-warnings 0` -> exit 0
3. `[x]` `npx vitest run` -> **435/435** (dulu 422; +3 `wafaCandidates.test.ts`, +3 `filterStudents.test.ts`, selebihnya dari sesi lain)
4. `[x]` `npm run build` -> sukses
5. `[x]` `curl localhost:5174` -> 200
6. `[x]` `POST /rest/v1/rpc/admin_table_stats` dengan anon -> `401` + `42501 permission denied for function admin_table_stats` (bukan 404), bukti fungsi ada dan grant tetap tertutup
7. `[ ]` Setelah `0078` dijalankan user: DatabasePage memuat "Riwayat Wafa" dengan angka benar
8. `[ ]` Hapus satu ujian di tab Wafa -> baris muncul di Tempat Sampah -> **Pulihkan** -> tingkat santri kembali; hapus lagi -> **Hapus permanen** -> hilang
9. `[ ]` Catat ujian dengan tanggal mundur pada level lebih rendah -> badge **tidak** turun

Nomor 7, 8, dan 9 butuh klik browser. `agent-browser` dan Playwright tidak terpasang di mesin ini, jadi bagian itu diserahkan ke user dan dicatat terbuka di Delivery Gate (R-35).

Status 2026-11-29: seluruh kerja kode (P0, P1, P2, P3) selesai. `0078_admin_wafa.sql` sudah dijalankan user; angka `0` yang sempat muncul di DatabasePage memang benar karena tabel riwayat masih kosong. Yang menunggu Anda: nomor 7-9, yaitu mengisi satu ujian lalu menguji Pulihkan/Hapus permanen dan badge setelah ujian mundur.

## Gotcha yang harus dicatat di MEMORY

- `admin_table_stats()` memakai daftar tabel **hardcoded** di `0062`. Menambah tabel baru cukup di `TABLE_CONFIG` untuk label, tetapi angka baris akan `0` sampai fungsinya diganti migrasi baru. Ini jebakan yang tidak kelihatan dari frontend.
- `admin_trash_items()` sebaliknya **generik** (`to_jsonb`), jadi registrasi sampah hanya perlu entri `TRASH_TABLES`; cabang SQL hanya untuk judul yang butuh nama relasi.
- Tingkat Wafa adalah **pencapaian tertinggi**, bukan ujian bertanggal terakhir. Jangan "menyederhanakan" `latestWafaLevel` kembali jadi `rows[0]`.
