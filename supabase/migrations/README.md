# Migrasi Database

Folder ini **aktif** hanya untuk migrasi baru. Seluruh 125 file historis
(`0001`–`0117` + `_manual_hafalan_note_backfill.sql`) sudah **diarsipkan** ke
[`_archive/`](./_archive/) — tidak dihapus, hanya dipindah. Git tetap menyimpan
riwayatnya (`git log -- supabase/migrations/_archive`).

## Aturan penting

1. **Jangan pernah me-rename / me-renumber file lama.** Supabase melacak migrasi
   ter-apply berdasarkan **nama file**. Mengganti nama = dianggap migrasi baru =
   bisa dijalankan ulang dan merusak data. Aturan ini berlaku untuk file di
   `_archive/` maupun di root.
2. File di `_archive/` **tidak** dijalankan otomatis oleh tool apa pun; ia hanya
   catatan sejarah. Mereka sudah diterapkan ke database produksi.
3. Migrasi baru ditulis di root folder ini, nomor lanjut dari `0118_…`.
   Cek dulu tidak ada nomor kembar: `glob supabase/migrations/*.sql`.
4. Sebagian migrasi lama diterapkan **manual** lewat Supabase SQL Editor, bukan
   `supabase db push` (lihat `_archive/ORDER.md` §alasan). Jangan mengandalkan
   replay dari nol tanpa memeriksa urutan di `_archive/ORDER.md`.
5. 14 file terakhir (`0102`–`0117` + backfill) baru di-commit pada
   `f263b3e` — sebelum itu untracked. Jangan menghapus `_archive/` tanpa
   memastikan database bisa dipulihkan dari backup.
6. **pgcrypto ada di schema `extensions`, bukan `public`.** Setiap
   `create or replace function` yang memakai `hmac`, `digest`,
   `gen_random_bytes`, atau `pgp_sym_*` wajib menulis
   `set search_path = public, extensions` **di badan fungsinya**.
   `alter function … set search_path` di migrasi lain **tidak bertahan**:
   DDL `create or replace` mengganti konfigurasi fungsi, bukan menambah.
   Ini pernah terjadi dua kali (0118 menimpa 0119; 0111/0114 asli hanya
   `public`). Perbaikan terakhir: `0119`, `0121`, dan tiga file `_archive/`
   (`0111`, `0114`, `0117`) diselaraskan agar menjalankan ulang migrasi lama
   tidak memunculkan `function hmac(text, text, unknown) does not exist`.

## Kenapa arsip, bukan squash

Squash ke satu `baseline.sql` butuh `pg_dump` dari database produksi dan
mengaktifkan ledger CLI. Itu ditunda sampai benar-benar perlu bootstrap DB baru
dari nol. Selama produksi memegang schema, 125 file arsip ini tidak berbahaya.
Rencana lengkap: `docs/PLAN-code-cleanup.md` §Migrasi.
