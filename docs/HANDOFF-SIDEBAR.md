# Handoff: Sidebar Laporanmu

Dokumen ini untuk melanjutkan pekerjaan sidebar di sesi baru. Semua angka di
sini dihitung dari kode, bukan dari ingatan. Yang **BELUM TERVERIFIKASI**
ditandai eksplisit.

---

## 1. Baca dulu, sebelum menyentuh apa pun

| File | Isinya |
|---|---|
| `AGENTS.md` | Aturan proyek. Wajib, terutama **aturan 2** (satu domain = satu route + tab, jangan pecah jadi beberapa menu) dan **aturan 8** (nama file/fungsi/type English, copy UI Indonesia). |
| `docs/PRD …SIAKAD.md` **§12–§14** | Backlog resmi menu: apa yang ADA / PERLUAS / BARU, prioritas P1–P3, dan daftar duplikat yang **dilarang dibangun dua kali**. Ini sumber kebenaran untuk menambah menu, bukan daftar keinginan. |
| `MEMORY.md` | Cari entri "Ikon navigasi", "Badge sidebar", "Beban Mengajar", "Biaya & Tagihan", "Peluncur kategori". Semua gotcha sidebar ada di sana. |
| `.opencode/skills/antislop/SKILL.md` + `antislop-layoutmobile/SKILL.md` | Filter wajib untuk UI dan mobile. |

---

## 2. Keadaan sekarang

### Sumber tunggal

`src/shared/constants/navItems.tsx` — **satu-satunya** tempat menu didefinisikan.
`Sidebar.tsx` dan `BottomNav.tsx` hanya me-render `item.icon`/`item.label`;
`Topbar.tsx` memakai `NAV_GROUPS` yang sama untuk pencarian; `AppLauncher.tsx`
untuk peluncur kategori. Perubahan di satu file ini menyebar ke keempat tempat —
jangan mengubah menu di `Sidebar.tsx`.

### Hitungan (dihitung dari kode, 2026-12-04)

| Grup | Item |
|---|---|
| Ringkasan | 3 |
| Kesantrian | 8 |
| Akademik | 8 |
| Kegiatan Santri | 3 |
| Keuangan & Aset | 3 |
| Master Data | 6 |
| Sistem | 4 |
| Dashboard (di luar grup) | 1 |
| **Total** | **36** |

- **Badge (7)**: `attendance_missing`, `leave_overdue`, `admissions_new`,
  `counseling_urgent`, `library_overdue`, `spp_arrears`, `students_no_class`.
- **Flag-gated**: 19 item punya `flag: 'module.*'`; matikan flag = menu hilang.
- **Alias**: 60+ path lama di `ALIAS_REDIRECTS` (`router.tsx`) tetap hidup.

### Kontrak yang TIDAK BOLEH rusak

1. **Satu domain = satu menu.** Fitur baru di domain yang sama jadi tab/drawer.
   Contoh nyata: `/teaching-load` pernah jadi menu sendiri padahal hanya alias
   ke `/teachers?tab=workload` → penanda aktif selalu salah, dan menu jadi
   pintu kedua. Sudah dihapus.
2. **`matchesLocation(to, pathname, search)`** di `navItems.tsx` adalah satu-
   satunya cara mencocokkan item aktif. Path polos cocok dengan turunannya;
   item bertab hanya cocok bila `?tab=` sama. Dipakai Sidebar + BottomNav.
   Jangan kembali ke `pathname === item.to`.
3. **Ikon unik per grup** dijaga `navItems.test.ts` (baca `icon.displayName`,
   bukan `icon.name` — di AntD `name` undefined). Ikon grup juga tidak boleh
   sama dengan ikon itemnya.
4. **Key badge harus ada di RPC**; dijaga tes, karena salah ketik hanya membuat
   badge diam-diam tidak pernah muncul tanpa error.
5. **Angka badge satu sumber**: `nav_badges()` (0095, 0097) membaca
   `task_center()` (0082). Jangan menulis query duplikat — tambahkan field di
   `task_center()`, petakan di `nav_badges()`.

---

## 3. Yang sengaja TIDAK dibangun (jangan mengulang)

| Keputusan | Alasan |
|---|---|
| **Mode sub-app** (klik kategori → sidebar berganti) | 4 dari 7 grup hanya 3–4 item. Mode = satu klik + kehilangan konteks demi 3 tujuan; kerja lintas domain (Santri → tagihan → WA) jadi 6 klik dari 3. Yang dibangun: `AppLauncher` (navigasi saja). |
| **Menu LMS/Pembelajaran** | Non-goal `PRD-Sidikmu-Replacement.md:87` + `MEMORY.md`. PLN-nya P3 di §12, jadi menunggu keputusan produk, bukan inisiatif agent. |
| **Badge untuk utang data** | `students.no_phone`=50, `classes.no_homeroom`=10 sengaja **bukan** badge. Aturan: badge = kerja hari ini, bukan utang kelengkapan. Angka merah permanen melatih orang mengabaikan badge, termasuk `leave_overdue` yang mendesak. |
| **Menu baru untuk master data** | Master Data dipakai semua domain. Menambah 1 menu di sini menambah beban semua alur kerja, bukan satu. |

---

## 4. Kandidat berikutnya (dari PRD §12, urut prioritas)

Semua ini **tab**, bukan baris sidebar baru:

| Prioritas | Item PRD | Tempat | Catatan |
|---|---|---|---|
| P1 | Kurikulum & Perangkat Ajar | Akademik | BARU; paling besar, butuh skema sendiri (CP/TP/ATP, modul ajar, silabus, supervisi). |
| P1 | Peringatan Dini + Analitik Risiko | tab di `/warnings` | PERLUAS; `student_risk()` belum ada. |
| P1 | Halaqah + Target Juz & Analitik Tahfizh | tab | Target Juz **sudah** dibangun (`TahfidzTargetsTab`); Analitik Tahfizh belum. |
| P2 | Izin Keluar + Kunjungan & Penjemputan | tab | Perlu tabel `visits`/`pickups`; **satu alur gerbang**, jangan bikin kedua. |
| P2 | Asrama + Piket/Patroli | tab | Jurnal Pengasuhan **sudah** dibangun (`DetailCareJournalTab`). |
| P2 | Kepegawaian (grup baru) | grup sidebar | Cuti & Izin BARU P2; Guru & Staf pindah dari Master Data. Ini satu-satunya kandidat yang **menambah baris grup**. |

Sisanya P3 (Koperasi, ZIS/Wakaf, RKAS, LMS, Akreditasi) menunggu keputusan
produk.

---

## 5. Gotcha yang sudah memakan korban

- **Nomor migrasi sering bentrok.** `0093` & `0094` terpakai dua kali, `0096`,
  `0100`, `0101` diambil pekerjaan paralel. Jalankan `glob supabase/migrations/0*.sql`
  sebelum menomori.
- **`create trigger` tidak idempoten** → `42710 trigger already exists` saat file
  dijalankan ulang setelah gagal di tengah. Selalu `drop trigger if exists` dulu.
- **Label panjang menggeser pil badge.** "Tagihan & Pembayaran" (151px) terpotong
  begitu item punya badge (ruang label turun ke 112px). Batas aman ±140px.
  Ukur, jangan tebak: render di Plus Jakarta Sans 14px pada lebar konten 226px.
- **`AppstoreOutlined` bertabrakan** dengan EntitySwitcher → peluncur memakai
  `UnorderedListOutlined`.
- **Sesi paralel menulis file yang sama.** `navItems.tsx` pernah ditambah menu
  `/organization` + `/office` oleh sesi lain di tengah pekerjaan. Baca ulang
  sebelum edit, dan sesudah edit jalankan tes ikon.
- **`agent-browser` diblokir Device Guard** di mesin ini. Verifikasi visual lewat
  screenshot tidak bisa; pakai pemeriksaan statis + `tsc` + tes.

---

## 6. Perintah verifikasi

```
npx tsc -b
npx eslint src/shared/constants/navItems.tsx src/layouts
npx vitest run src/shared/constants    # penjaga ikon, path, alias, badge
npx vitest run src/features/admin      # shell bertab, RBAC, URL
```

---

## 7. Status

- **Sudah**: 7 ikon diganti sesuai bentuk glyph, penjaga ikon unik, pencocokan
  aktif sadar `?tab=`, "Beban Mengajar" dihapus, "Keuangan SPP" → "Biaya &
  Tagihan", 7 badge dari `task_center()`, peluncur kategori, a11y `aria-hidden`.
- **Sudah (0108)**: tab Mutabaah menjadi **7 KAIH** (`/worship?tab=mutabaah`)
  dengan sub-tab Rekap, Input Harian, dan Master. Tidak ada baris sidebar baru;
  flag `module.kaih` terpisah dari `module.spiritual`.
- **BELUM TERVERIFIKASI**: klik-through login-gated di browser (tidak ada
  kredensial + `agent-browser` diblokir). Semua klaim di atas berbasis
  `tsc`/eslint/tes dan render replika, bukan app asli.
