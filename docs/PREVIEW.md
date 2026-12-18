# PREVIEW — peta semua halaman & tab

Panduan klik-klik untuk memeriksa seluruh fitur. Semua URL relatif ke
`http://localhost:5174`.

## Sebelum mulai

- Login sebagai **manager** untuk melihat hampir semua menu. Untuk panel admin,
  login sebagai **admin/developer**.
- Beberapa menu bisa hilang karena **feature flag** mati (Inventaris, Jadwal,
  Halaqah, Ekskul, Perpustakaan, Tabungan, Asrama, Gerbang, PPDB, Rapor, Nilai,
  CBT, Keuangan, Evaluasi, Ibadah, Dokumen). Nyalakan di
  **Panel Admin → Sistem & Otomasi → Pengaturan Sistem**.
- Urutan paling cepat: buat 1 tahun ajaran → 1 kelas → 2 santri → 1 pegawai.
  Tanpa itu banyak tab menampilkan empty state yang benar, bukan rusak.

## 1. Kesantrian

| Halaman | URL | Tab yang dicek |
|---|---|---|
| Santri | `/students` | Santri Aktif, Rekap Prestasi, **Beasiswa**, Hub Wali, Arsip, Alumni, Tracer |
| PPDB | `/admissions` | Kotak Masuk, Arsip |
| Asrama | `/dorms` | Kamar, Penempatan Santri |
| Absensi | `/attendance` | Santri, Mapel, Pegawai, Mesin, Pengaturan |
| Izin Keluar | `/leave-permit` | Daftar Izin, **Rekap per Kelas** |
| Gerbang | `/gate` | Log gerbang, scan QR |

## 2. Pembinaan

| Halaman | URL | Tab yang dicek |
|---|---|---|
| Poin & Disiplin | `/discipline` | Catatan & Sanksi (Catatan, Skorsing), Aturan |
| BK | `/counseling` | Sesi, Surat Resmi |
| Kesehatan | `/health` | Rekam Medis, Observasi, Stok Obat |
| Halaqah | `/halaqah` | Absensi, Setoran*, Kelompok, Penilaian, Prestasi, Capaian Juz |
| Ibadah | `/worship` | Wudhu, Sholat, Hafalan Hadist, Hafalan Doa, Mutabaah* |
| Ekskul | `/extracurricular` | Kegiatan, Absensi |

`*` tampil hanya bila flag/izinnya aktif.

## 3. Akademik

| Halaman | URL | Tab yang dicek |
|---|---|---|
| Jadwal | `/schedules` | Grid per hari, substitusi, riwayat |
| Nilai & Leger | `/grades` | Nilai Kelas, Leger |
| Evaluasi & Asesmen | `/instruments` | Kelola, Hasil |
| CBT | `/cbt` | **Jadwal Ujian** (bisa ditautkan ke sesi CBT), Bank Soal, Ujian, **Hasil** |
| Rapor | `/report-cards` | Rapor per kelas, Arsip |
| Dokumen | `/documents` | Cetak Rapor, KHS, Transkrip, Buku Induk, Yudisium |
| Kokurikuler | `/cocurricular` | Profil Lulusan, Kegiatan, Nilai Kokurikuler, Pengaturan Nilai |
| Formulir | `/forms` | Formulir cetak per jenis |
| **Kurikulum** | `/curriculum` | Dokumen, Supervisi, **Materi Ajar** (kelas + mapel), **Pengumpulan** |

## 4. Keuangan & Aset

| Halaman | URL | Tab yang dicek |
|---|---|---|
| Biaya & Tagihan | `/finance` | Kewajiban (filter **Tunggakan**), Pembayaran (+**rekonsiliasi**), **Kas**, **Pengeluaran**, **Koperasi**, **ZIS**, **RKAS** |
| Tabungan | `/savings` | Akun, **Transaksi** |
| Inventaris | `/inventory` | Barang, Riwayat Mutasi, **Tiket Kerusakan**, **Peminjaman Aset**, **Pengadaan**, **Perawatan** |
| Perpustakaan | `/library` | Buku, Peminjaman, **Denda** (bayar tabungan/tunai), **Reservasi** |

Uji khusus aset: pinjam 3 unit → stok turun; kembalikan → stok naik; pinjam
melebihi stok → toast "Stok … tidak cukup".

Uji koperasi: catat penjualan 2 unit → stok turun; nyalakan "Bayar dari
tabungan" + pilih santri → saldo tabungan terpotong dan pesan menampilkan
sisa saldo.

## 5. Data Induk

| Halaman | URL | Tab yang dicek |
|---|---|---|
| Pegawai | `/employees` | Data, Wali Kelas, Beban Mengajar, Cuti & Izin, Dokumen & Kontrak, **Payroll** (mata anggaran RKAS), Arsip |
| Kelas | `/classes` | Kelas Aktif, Arsip, Program Khusus* |
| Mapel | `/subjects` | Data Mapel, CP/TP |
| Tahun Akademik | `/academic-years` | Tahun, Kalender/Periode |
| Organisasi | `/organization` | Struktur, Penugasan |

Uji payroll: buat periode → catat 2 gaji → finalkan → item terkunci → buka
kembali sebagai admin → cetak slip per baris atau "Cetak Slip" per periode.

## 6. Administrasi & Sistem

| Halaman | URL | Tab yang dicek |
|---|---|---|
| Persuratan | `/office` | Surat, Penomoran |
| Pengumuman | `/announcements` | Daftar & editor |
| **Helpdesk** | `/helpdesk` | Tiket, detail, komentar, penugasan, status |
| Pengaturan | `/school` | Notifikasi, PIN |
| Panel Admin | `/admin` | Ringkasan, Pengguna, Peran (role kustom tanpa migrasi), Akses Portal, Pengaturan, Otomasi, Integrasi*, Basis Data, Sampah, Penyimpanan, Media, Analisis AI, Jejak Audit |

## 7. Halaman publik (tanpa login)

| Halaman | URL | Yang dicek |
|---|---|---|
| Landing | `/` | Menu publik |
| Cek Wali | `/check` | Kode registrasi + PIN |
| **Kumpulkan Tugas** | `/submit` | Kode + PIN, pilih tugas, kirim tautan |
| Verifikasi Rapor | `/verify` | Token verifikasi |
| Login | `/login` | Masuk staf |

Uji `/submit` di jendela incognito: masukkan kode + PIN, daftar tugas yang
muncul hanya untuk kelas santri, kirim tautan, lalu cek di
`/curriculum?tab=submissions` dan beri nilai.

## 8. Mobile

Ulangi minimal tiga halaman di lebar 390px dan 768px:

- `/students` — kartu, bukan tabel melebar
- `/attendance` — tombol massal tetap terjangkau
- `/finance?tab=rkas` — chip ringkasan tidak menumpuk

## 9. Yang kosong itu wajar

- Tab **Pengumpulan** kosong sampai ada santri mengirim lewat `/submit`.
- **Riwayat Mutasi** kosong sampai ada pinjam/mutasi barang.
- **Tiket Kerusakan** dan **Peminjaman Aset** kosong sampai dibuat.
- **Beasiswa** kosong sampai dicatat; Prestasi memakai `student_achievements`
  yang sudah ada.
- **Payroll** menampilkan "belum ada periode" sampai periode dibuat.
- **Helpdesk**, **Koperasi**, **ZIS**, **RKAS** mulai kosong.
