# Rollout RBAC di Database (migrasi 0120)

Dokumen ini menemani `supabase/migrations/0120_rbac_enforce.sql` dan
`supabase/tests/rbac_matrix.sql`. Tujuannya: matriks izin di tab **Peran &
Hak Akses** benar-benar menolak permintaan API, bukan hanya menyembunyikan
tombol, tanpa memutus embed PostgREST yang sudah berjalan.

## Apa yang berubah

| Sebelum | Sesudah |
| --- | --- |
| `profiles.role` bertipe enum `app_role` | `text`; role kustom dari tabel `roles` bisa dipakai |
| Izin hanya dibaca klien (`useRbac`) | `has_permission(perm)` + policy **restrictive** INSERT/UPDATE/DELETE |
| Mencabut semua izin sebuah role = kembali ke default kode | `role_overrides` menandai konfigurasi eksplisit, nol izin = nol |
| Simpan matriks = delete lalu insert terpisah | RPC `set_role_permissions` (satu transaksi) |

SELECT **sengaja tidak diubah** (tetap `is_staff()`). Itu batas data yang sudah
berlaku hari ini, dan embed PostgREST akan gagal bila izin baca per tabel
dipersempit di level policy. Celah yang ditutup adalah aksi tulis.

## Gotcha yang sudah ditangani di file migrasi

Jangan menghapus blok-blok ini saat mengedit migrasi:
1. **`0A000 cannot alter type of a column used in a trigger definition`.**
   `trg_profiles_entity_membership` (0092) memakai `update of role`, jadi
   Postgres menolak `alter column role type text`. Migrasi melepas trigger itu
   dulu, mengubah tipe, lalu membuatnya ulang. Default juga dilepas dulu karena
   `'pending'::app_role` tidak bisa di-cast otomatis ke text.
2. **`guard_profile_role` (0066) melempar saat normalisasi role.** Di SQL
   Editor, `auth.uid()` terisi sehingga `update profiles set role = ...`
   selalu gagal ("Tidak boleh mengubah role akun sendiri"). Trigger dilepas
   sementara lalu dibuat ulang.
3. **FK ke `roles`.** Bila 0039 belum dijalankan, seed `role_overrides`/
   `role_permissions` gagal karena role belum ada. Migrasi menanam baris role
   bawaan dengan `on conflict (key) do nothing` lebih dulu.
4. **`54023 cannot pass more than 100 arguments`.** Peta 58 tabel tidak boleh
   dibangun dengan `jsonb_build_object` (maks 50 pasangan). Migrasi memakai
   `values` + loop; jangan "merapikan" kembali ke `jsonb_build_object`.
5. **Tabel kosong untuk guru, normal untuk admin.** Ini bukan soal izin.
   Policy baca `students`/`classes` memuat `entity_id = current_entity_id()`,
   dan `current_entity_id()`/`entities_select` memberi bypass hanya untuk
   developer/admin. Guru **wajib** punya baris `entity_members`; tanpa itu
   daftar entity kosong, header entity tak pernah terkirim, dan semua baris
   ber-`entity_id` tersaring. Keanggotaan dibuat trigger
   `trg_profiles_entity_membership` — yang dilepas 0120 saat mengubah tipe
   kolom. Bila gagal dibuat ulang, staf baru tidak pernah menjadi anggota.
   Perbaikan/backfill: `0122_entity_membership_backfill.sql` (idempoten).
   Uji: sebagai guru, `select * from entity_members where profile_id = auth.uid()`
   harus ≥ 1 baris.

## Langkah rollout

1. **Jalankan migrasi** di SQL Editor (satu transaksi, jangan `supabase db push`):
   ```
   supabase/migrations/0120_rbac_enforce.sql
   ```
2. **Verifikasi**. Jalankan seluruh isi `supabase/tests/rbac_matrix.sql`.
   Output harus **kosong** (tidak ada baris selain `PASS`/`SKIP`). Bila ada
   `FAIL`, jangan lanjut.
3. **Nyalakan enforcement** di Admin > Pengaturan Sistem: flag
   `rbac.enforce_db`. Sebelum dinyalakan, `has_permission()` selalu `true`
   sehingga perilaku persis seperti versi sebelumnya.
4. **Uji nyata di staging**:
   - Login sebagai `manager`, cabut `finance:delete` lewat tab Peran. Tombol
     hapus wajib hilang, dan `DELETE /spp_obligations?id=...` lewat REST harus
     ditolak (`403`/`42501`).
   - Login sebagai `teacher`, buka `/grades`. Menyimpan nilai tetap berhasil
     (guru pemilik `class_subject`), tabel lain yang tidak diizinkan ditolak.
   - Buka `/students`, `/classes`, `/schedules` sebagai guru. Embed
     (`classes`, `teachers`) harus tetap termuat; bila kosong, SELECT ikut
     terkena (bukan yang diinginkan) — kembalikan flag ke MATI dan laporkan.
5. Setelah lolos, nyalakan flag di produksi.

## Kalau ada yang rusak

- **Semua tulis ditolak staf**: matikan `rbac.enforce_db`. Perilaku kembali
  ke berbasis role keras tanpa mengubah data.
- **Daftar kosong karena embed**: periksa apakah policy SELECT ikut terpasang
  (harusnya tidak). `select * from pg_policies where policyname like 'rbac_%'`
  harus hanya berisi insert/update/delete.
- **Role kustom masih ditolak saat membuat akun**: pastikan role itu ada di
  tabel `roles` dan Edge Function `create-user` sudah di-deploy ulang.

## Batasan yang diketahui

- Policy matriks dipasang per tabel domain (lihat `v_map` di migrasi). Tabel
  baru yang berperiode wajib ditambahkan ke peta itu lewat migrasi berikutnya,
  atau tabel tersebut hanya memakai policy lama.
- `set_role_permissions`/`reset_role_permissions` hanya untuk `is_rbac_admin()`
  (developer/admin).
- Role `developer` dan `admin` tidak pernah ditandai di `role_overrides`
  karena izinnya dikunci penuh; jangan menambahkannya tanpa baris izin.
