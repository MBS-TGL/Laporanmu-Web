# Verifikasi Multi-tenant & Arsip

Dokumen ini menemani `supabase/tests/verify_multitenant.sql`.
Tujuannya membuktikan tiga hal: isolasi antar-lembaga, rapor final tidak bisa diubah staf, dan tahun terkunci menolak tulis.

## Prasyarat

- Migrasi `0092`, `0093`, `0094` sudah diterapkan di staging.
- Ada minimal satu staf dengan role `manager` atau `teacher` dan punya baris di `entity_members`.
- Ada satu tahun ajaran aktif.

## Menjalankan uji otomatis

1. Buka Supabase SQL Editor di staging.
2. Salin seluruh isi `supabase/tests/verify_multitenant.sql`.
3. Jalankan sekaligus. File berakhir dengan `rollback`, jadi data uji tidak tertinggal.
4. Lihat panel Notices. Harus muncul:
   - `PASS: buku entity sendiri terbaca`
   - `PASS: buku entity B tersembunyi`
   - `PASS: spoof header ditolak, fallback ke entity sendiri`
   - `PASS: rapor final menolak perubahan staf`
   - `PASS: tahun terkunci menolak update`

Kalau muncul `FAIL`, transaksi akan error dan rollback. Baca pesan `FAIL` untuk tahu bagian mana yang bocor.

## Uji manual di aplikasi

1. Login sebagai staf entity A. Pastikan data (santri, kelas, keuangan) hanya milik A.
2. Buka `EntitySwitcher`. Daftar entity harus hanya berisi entity tempat staf menjadi anggota (developer/admin melihat semua).
3. Kalau punya dua entity nyata, ganti ke entity B dan pastikan daftar data berubah serta tidak ada data A yang bocor.
4. Buka rapor periode yang sudah difinalkan. Coba ubah nilai. Harus ditolak dengan pesan "Rapor periode ini sudah difinalkan".
5. Dari akun admin, buka finalisasi lewat halaman Pratinjau. Setelah dibuka, edit harus bisa lagi.
6. Kunci satu tahun di halaman Tahun Akademik. Coba simpan absensi atau rapor periode itu. Harus ditolak dengan pesan tahun terkunci.

## Kalau gagal

- **Buku entity B terbaca**: cek policy `entity_scope` di tabel terkait dan pastikan `entity_id` semua baris tidak null.
- **Spoof header lolos**: cek `current_entity_id()` sudah versi 0092 dan `entity_members` terisi.
- **Rapor final bisa diubah staf**: cek `block_finalized_report` sudah versi 0092 (`current_user`), bukan versi 0091 (`set_config`).
- **Tahun terkunci masih bisa ditulis**: cek trigger `guard_year`/`guard_year_month` terpasang dan `academic_years.is_locked` benar.

## Catatan

Skrip membuat entity uji `Uji Entity B` lalu me-rollback. Untuk uji manual dua entity, buat entity nyata lewat halaman Administrasi.
