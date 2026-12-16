# UI Pattern — halaman data bertab

Pola resmi halaman data di proyek ini. Acuan hidup: `src/features/students/StudentsPage.tsx`
beserta tab dan komponennya. Dokumen ini menjelaskan **kenapa** tiap keputusan diambil,
supaya halaman baru tidak mengarang pola sendiri.

Baca dokumen ini sebelum membuat halaman data baru, lalu `SKILLS.md` untuk kerangka
folder dan `api.ts`/`hooks.ts`.

---

## 0. Urutan baca untuk kerja UI

1. `DESIGN.md` — arah: identitas, palet, tipografi, dial motion.
2. `docs/UI-PATTERN.md` (dokumen ini) — struktur dan nilai visual yang sudah terbukti.
3. `docs/GLOSSARY.md` — istilah baku sebelum menulis label.
4. Skill `antislop` — filter, dengan mode yang disepakati.

Dial proyek: **ENERGY 2 / RHYTHM 2 / MOTION 2**.

---

## 1. Kerangka halaman (shell)

Shell harus **tipis**: tidak merender data, hanya menyusun lapis dan meneruskan props.
State, query, dan mutasi tinggal di page; tab bersifat presentasional.

```
<TabActionsContext.Provider value={actionsHost}>
  <ShellStagger>                  // motion: stagger 60ms
    <ShellItem><PageHeader/></ShellItem>     // judul + subtitle + slot aksi
    <ShellItem><Tabs/></ShellItem>           // isi tab
  </ShellStagger>
</TabActionsContext.Provider>
```

**Aturan mutlak:** judul dan subtitle dirender **di atas tab bar**, bukan di dalam tab.
Tab hanya berisi toolbar lalu konten. Alasannya: judul yang berpindah saat tab berganti
membuat posisi mata melompat setiap klik.

Multi-fungsi se-domain = **satu route + Tabs `?tab=`** (`useUrlTab`), bukan beberapa route.
Detail entitas = **Drawer**, bukan route.

### Contoh kerangka minimal

```tsx
const TAB_ITEMS = [
  { key: 'active', label: 'Aktif' },
  { key: 'archive', label: 'Arsip' },
]

const TAB_META: Record<string, { title: string; subtitle: () => string }> = {
  active: { title: 'Santri', subtitle: () => 'Kelola santri aktif' },
  archive: { title: 'Arsip Santri', subtitle: () => 'Pulihkan santri terarsip' },
}

export function XPage() {
  const { tab, setTab } = useUrlTab('active', {
    keys: TAB_ITEMS.map((t) => t.key),
    legacy: { aktif: 'active' },
  })
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)
  const meta = TAB_META[tab] ?? TAB_META.active

  return (
    <TabActionsContext.Provider value={actionsHost}>
      <ShellStagger>
        <ShellItem>
          <PageHeader
            title={meta.title}
            subtitle={meta.subtitle()}
            extra={<div ref={setActionsHost} style={{ display: 'flex', alignItems: 'center' }} />}
          />
        </ShellItem>
        <ShellItem>
          <Tabs
            activeKey={tab}
            onChange={setTab}
            items={TAB_ITEMS.map((t) => ({
              ...t,
              children: t.key === 'active' ? <ActiveTab active={tab === 'active'} /> : <ArchiveTab />,
            }))}
          />
        </ShellItem>
      </ShellStagger>
    </TabActionsContext.Provider>
  )
}
```

`active` wajib diteruskan ke tiap tab: AntD tetap memasang pane yang pernah dibuka, jadi
tanpa gerbang itu aksi dua tab bisa menumpuk di slot yang sama.

### 1a. Dua tingkat tab: bedakan bentuknya

Kalau satu domain butuh pengelompokan lagi (mis. `Absensi → Pengaturan → Titik QR`),
**jangan** menumpuk dua `Tabs` dengan gaya yang sama. Hasilnya dua baris underline abu-abu
yang tampak sederajat; mata tidak tahu mana induk dan mana anak, dan judul halaman jadi
tiga lapis label.

Aturan:

- Level 1 (domain) memakai AntD `Tabs` biasa, gaya underline.
- Level 2 memakai `TabBar` dari `shared/components/TabBar` dengan `variant="pill"`.
- `TabBar` dipilih, bukan `Tabs`, karena `Tabs` menyembunyikan tab ke menu "..." di layar
  sempit; `TabBar` men-scroll horizontal sehingga keempat sub-tab tetap terlihat di 390px.
- Nama sub-tab tidak mengulang nama induk: induk "Pengaturan" tidak perlu anak
  "Setting Dashboard"; pakai "Mode Presensi".
- Panel yang pernah dibuka tetap ter-mount dengan `hidden`, bukan di-`return null`, supaya
  query dan state lokal (filter, pencarian) tidak diulang saat berpindah pill.
- `TabBar` menerima `count` opsional: angka kecil di samping label untuk antrean kerja
  (arsip, alumni, tracer). Nilai nol tidak ditampilkan karena badge kosong menyandera perhatian.
- Setiap panel diberi `role="tabpanel"` + `aria-labelledby` ke id tab-nya.

Acuan hidup: `features/admin/AdminPage.tsx` (5 grup + pill sub-tab) dan
`features/attendance/settings/AttendanceSettingsPage.tsx`.

### 1b. Urutan tata letak halaman bertab

Semua halaman bertab wajib mengikuti urutan dari atas ke bawah:

1. **`PageHeader` di level halaman** (bukan di komponen isi tab). Judul,
   subjudul, dan tombol aksi dirender di sini. Subjudul dan tombol aksi
   menyesuaikan tab aktif. Tidak boleh ada judul ganda di dalam panel tab.
2. **`TabBar` level 1** (underline), komponen yang sama dengan `StudentsPage`.
3. **`TabBar` pill level 2**, hanya bila grup punya 2+ sub-tab.
4. Info, statistik, filter, dan konten.

`AntD Tabs` tidak dipakai untuk navigasi halaman bertab; ganti dengan `TabBar`
supaya tab bisa di-scroll di layar sempit dan tidak hilang ke menu "...".
Panel yang pernah dibuka tetap ter-mount dengan `hidden`; panel aktif memakai
`role="tabpanel"`, `id`, dan `aria-labelledby` ke tab-nya. Tetapkan `keys` pada
`useUrlTab` agar nilai `?tab=` usang jatuh ke tab default.

Pengecualian: tab di dalam Drawer, view switch `/report-cards`, dan tab lokal
di dalam konten/Card (bukan navigasi halaman, mis. TabBar internal di detail
atau halaman publik `/check`).

---

## 2. Tipografi

Font: **Plus Jakarta Sans Variable**, fallback `-apple-system, Segoe UI, Roboto`.

| Elemen | Ukuran | Berat | Catatan |
|---|---|---|---|
| Judul halaman | 22px | 700 | `letter-spacing: -0.02em`, `line-height: 1.25` |
| Subtitle | 13.5px | 400 | `type="secondary"`, `margin-top: 2` |
| Label tab | bawaan AntD | 500 | aktif: garis indigo 2px |
| Header tabel | **11px** | 600 | `uppercase`, `letter-spacing: 0.06em`, `#94a3b8` |
| Nama orang | 14px | 600 | lewat `StudentName` (Title Case) |
| Baris sekunder sel | 12px | 400 | `colorTextTertiary` |
| Angka statistik | 16px | 700 | `tabular-nums` |
| Chip filter | 12.5px | 500 | dalam `Tag` pil |

Angka wajib `font-variant-numeric: tabular-nums`. Tanpa itu kolom angka bergeser tiap
nilai berubah dan tabel terasa "bergetar".

Jangan menulis ukuran font baru tanpa alasan. Tabel di atas adalah skala yang sudah
dipakai seluruh aplikasi.

---

## 3. Warna

Ambil dari token AntD (`theme.useToken()`), **jangan hardcode hex**. Nilai berikut berasal
dari `src/core/providers.tsx`:

```
primary #4f46e5   success #10b981   warning #f59e0b   error #ef4444
bgLayout #f8fafc  text #0f172a      secondary #475569  tertiary #64748b
border #e2e8f0    borderSecondary #eef2f7
radius 10 (LG 14) controlHeight 40
```

Palet aktif: 2–3 warna + 1 aksen (R-29). `StatChip` punya 7 warna semantik: `indigo`,
`sky`, `rose`, `emerald`, `amber`, `purple`, `slate`. Chip merender `bg {warna}1A` dan
`border {warna}66` saat hover atau aktif.

Pengecualian yang sah untuk hex: dokumen cetak (hitam-putih) dan `index.css` global.
Selain itu, hex di komponen adalah bug.

---

## 4. Header halaman (`PageHeader`)

`flex`, `space-between`, `flex-wrap`, `gap: 12`, `margin-bottom: 20`.

- **Kiri:** judul 22/700 + subtitle 13.5 sekunder.
- **Kanan:** `extra` — host aksi, diisi tiap tab lewat `useTabActions(active, node)`.

Urutan aksi (konsisten di semua tab):

1. Ikon utilitas: Muat ulang → Menu lainnya → Scan → Shortcut → Privasi
2. Tombol primary **terakhir**: aksi utama ("Tambah Santri")

Semua tombol ikon-only **wajib** `aria-label` + `Tooltip`. Tombol aksi utama pakai label
teks, bukan ikon: aksi yang paling penting tidak boleh menebak-nebak.

```tsx
const tabActions = useTabActions(
  active,
  <Space wrap>
    <Tooltip title="Muat ulang (R)">
      <Button aria-label="Muat ulang data" icon={<SyncOutlined spin={isFetching} />} onClick={reload} />
    </Tooltip>
    <Tooltip title="Shortcut keyboard (?)">
      <Button aria-label="Shortcut keyboard" icon={<QuestionCircleOutlined />} onClick={shortcuts.open} />
    </Tooltip>
    {canWrite && <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>Tambah</Button>}
  </Space>,
)
```

Subtitle boleh dinamis mengikuti filter, mis. `12 dari 47 santri aktif`. Ini lebih jujur
daripada total tetap saat daftar sedang tersaring.

---

## 5. Baris statistik (`StatChip`)

Chip adalah **kontrol**, bukan hiasan. Kalau bisa diklik, kliknya harus menyaring data.

```
inline-flex · padding 7px 14px 7px 10px · radius 12
[ikon 30×30 radius 9 bg 10%] [nilai 16/700] [label 12.5/500]
```

- `active` → border dan latar memakai warna chip (menandai filter sedang aktif).
- `hideIfZero` → chip bernilai nol tidak dirender. Chip kosong menyandera perhatian.
- `loading` → skeleton bar, bukan angka 0 yang menyesatkan.

Baris: `flex`, `flex-wrap`, `gap: 8`, `margin-bottom: 14`.

---

## 6. Toolbar

Satu baris `flex-wrap gap 12`, dipisah dari tabel dengan **garis putus-putus**:

```
padding-bottom: 14 · margin-bottom: 14 · border-bottom: 1px dashed colorBorderSecondary
```

Garis putus-putus (bukan solid) menandai bahwa toolbar dan tabel satu kesatuan Card,
bukan dua blok terpisah.

Urutan: `Segmented` status → `Segmented` gender → pencarian → pilih semua → filter lanjutan
→ tampilan tersimpan.

- Pencarian: `flex: 1 1 160px; min-width: 150`, `prefix={<SearchOutlined/>}`, `allowClear`.
- Filter lanjutan: semua `Select` pakai `flex: 1 1 0; min-width: 110` supaya membagi rata.
- Tombol **Reset** di baris yang sama dengan `margin-left: auto`, jangan sampai terlempar
  ke baris baru.

Filter lanjutan disembunyikan di balik tombol **Lainnya** dengan `Badge` berisi jumlah
filter aktif. Ini menjaga toolbar tetap satu baris di layar lebar.

### Chip filter aktif (`FilterChips`)

`Tag` `closable`, radius **999** (pil), `border: none`, `background: colorFillQuaternary`,
`padding-inline: 10`. Satu chip per filter, bisa dihapus sendiri.

Chip memberi jalan keluar: tanpa chip, orang harus membuka dropdown untuk tahu filter mana
yang sedang menyala.

---

## 7. Tabel

| Aspek | Nilai |
|---|---|
| Header bg | `#f8fafc`, teks `#475569`, uppercase 11px |
| Header split | transparan (tanpa garis vertikal) |
| Padding sel | `cellPaddingBlock: 13` |
| Hover baris | `#f8fafc` |
| Baris terpilih | `#eef2ff`, hover `#e0e7ff` |
| Garis antar baris | `#eef2f7` |

**Ikon sortir** diletakkan **tepat di samping judul kolom** (`inline-flex`, `gap: 6`), bukan
di ujung kanan. AntD default memakai `space-between` sehingga ikon terlempar ke tepi dan
tampak melayang antar kolom. Override ada di `index.css` dan butuh `!important` karena
urutan injeksi cssinjs tidak menentu.

**Baris berisiko** diberi latar merah 4.5% (`rgba(220, 38, 38, 0.045)`), hover 9%.
Penanda halus; bukan badge yang berteriak.

Urutan kolom: identitas (avatar 32 + nama + baris meta) → atribut pengelompok → status →
metrik → aksi. Kolom non-esensial pakai `responsive: ['md']`/`['lg']`, bukan disembunyikan
manual: AntD menangani penyusutan lebih rapi.

**Lebar tabel wajib ngepas di dalam kartu.** `tableLayout="fixed"` saja tidak menjamin:
bila tabel dibungkus `scroll={{ x: true }}`, AntD menulis `width: auto` pada `<table>`
sehingga lebar kolom dihitung dari isi, dan satu teks panjang (mis. penyelenggara prestasi)
menyeret seluruh tabel melewati tepi kanan kartu. Aturannya:

- Jangan pasang `scroll.x` pada tabel desktop yang harus selalu ngepas. Tanpa itu tabel
  memakai `width: 100%` milik AntD dan kolom tanpa `width` membagi sisa ruang.
- Kolom yang pasti (No, Tingkat, Tanggal, Aksi) diberi `width` eksplisit; sisakan satu-dua
  kolom teks tanpa `width` untuk menyerap sisa, dan beri `minWidth: 0` pada setiap flex
  child agar teks memotong dengan ellipsis, bukan mendorong kolom lain.
- Kolom sekunder disembunyikan lewat `responsive: ['lg']` / `['xl']`, bukan lewat scroll
  horizontal.
- Kolom aksi = jumlah tombol ikon 32px + padding sel 16px per sisi. Tiga tombol = 132px;
  kolom 108px membuat ikon ketiga meluber ke kanan.
- Tidak boleh ada sel yang wrap. Lebar minimum yang sudah teruji: kolom **No 64px**
  (di 48px header "NO" pecah dua baris karena padding sel 32px) dan kolom **tanggal 130px**
  untuk format `22 Nov 2026`. Nilai yang harus satu baris diberi `whiteSpace: 'nowrap'`;
  bila tetap tidak muat, potong dengan ellipsis + `title`, jangan biarkan wrap. Baris yang
  tingginya berubah antar record adalah gejalanya.

```tsx
const columns: TableColumnsType<Row> = [
  {
    title: 'Santri',
    key: 'name',
    sorter: true,
    sortOrder: sortOrderOf('name'),
    render: (_, row) => (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Avatar size={32} src={photoThumb(row.photo_url)}>{initials(row.name)}</Avatar>
        <div style={{ minWidth: 0 }}>
          <StudentName name={row.name} onClick={() => onDetail(row)} />
          <div style={{ fontSize: 12, color: token.colorTextTertiary }}>{row.registration_code}</div>
        </div>
      </div>
    ),
  },
  { title: 'Status', key: 'status', width: 130, responsive: ['md'], render: (_, r) => <StatusTag {...} /> },
]
```

Seleksi massal: dropdown berisi "Pilih semua hasil filter (N)", invert, dan "Kosongkan
pilihan". Checkbox header saja tidak cukup, karena orang perlu memilih lintas halaman.

**Baris bergrup (satu baris = beberapa record).** Ketika satu entitas disimpan sebagai
beberapa baris (mis. satu prestasi untuk semua anggota regu), sediakan mode "per grup"
yang menggabungkan baris berfield bersama identik. Aturannya:

- Grup adalah tampilan, bukan tabel baru: identitasnya turunan field (judul, kategori,
  jenis, tingkat, peringkat, penyelenggara, tanggal, tahun, semester). Jangan menambah
  kolom `group_id` hanya untuk ini.
- Baris grup memakai `expandable` untuk panel anggota: nama + NIS · kelas + aksi per
  anggota (Detail/Edit/Keluarkan). Kolom "Peserta" cukup jumlah; daftar nama tinggal
  di panel.
- Pilih massal memakai checkbox yang sama di kedua mode; di mode grup satu checkbox
  memilih seluruh anggota. `ActionBar` menampilkan jumlah baris yang benar-benar
  terpengaruh, bukan jumlah baris yang terlihat.
- Aksi massal dipecah per tahun ajaran karena tahun terkunci read-only; kegagalan satu
  tahun tidak membatalkan tahun lain, dan hasilnya dilaporkan dalam satu pesan.
- Pilihan menyimpan scope filter: berganti filter atau mode grup mengosongkan pilihan
  tanpa `setState` di dalam effect.
- **Soft delete wajib punya jalan pulang di layar yang sama.** Sediakan mode "Arsip" di
  toolbar yang membaca baris dengan `deleted_at` terisi, lalu ganti aksi baris menjadi
  Pulihkan (per baris, per grup, dan massal lewat `ActionBar`). Mode arsip tidak menawarkan
  Tambah/Impor/Edit; pulihkan dulu. Pemulihan tetap tunduk pada `guard_year`, jadi baris
  tahun terkunci dilaporkan gagal, bukan hilang diam-diam.
- **Hapus permanen hanya di mode arsip**, untuk baris yang sudah soft delete, digate
  `canDelete` dan selalu lewat konfirmasi danger ("tidak bisa dipulihkan"). Jangan
  menaruhnya di mode aktif.

---

## 8. Mobile: kartu, bukan tabel

Di bawah `md` (< 768px) tabel **diganti** daftar kartu, bukan di-scroll horizontal.

```
padding 12 · border 1px colorBorderSecondary · radius 10 · background colorBgContainer
```

- Target sentuh minimal **44×44**.
- Aksi jadi ikon 44px atau `Dropdown` menu.
- Kartu wajib membawa **pagination sendiri** kalau daftar lebih dari satu halaman. Tabel
  membawa pagination internal; kartu tidak. Ini bug yang sudah pernah terjadi: hanya 10 dari
  47 baris yang bisa dijangkau di ponsel.

```tsx
{screens.md === false ? (
  <>
    <div style={{ display: 'grid', gap: 10 }}>{rows.map(card)}</div>
    {total > pageSize && <Pagination simple … style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }} />}
  </>
) : (
  <Table … />
)}
```

Prinsipnya: **layout mobile adalah layout berbeda**, bukan desktop yang dikecilkan.

---

## 9. Bar aksi massal (`ActionBar`)

Melayang: `position: fixed`, `bottom: 24`, `left: 50%` + `x: '-50%'`, `radius 14`,
shadow `0 12px 32px rgba(15, 23, 42, 0.14)`.

Isi: `Tag` pil berisi jumlah → teks "Dipilih" → tombol aksi (`size="small"`) → tombol X
untuk membersihkan pilihan.

- Aksi destruktif: `danger: true`.
- Konfirmasi selalu `Popconfirm` dengan `cancelText: "Batal"`.
- Loading hanya di tombol pemicu, jangan dobel dengan `okButtonProps`.

Di mobile bar naik ke `bottom: calc(56px + env(safe-area-inset-bottom) + 12px)` supaya
tidak tertutup bottom nav, dan `flex-wrap` agar tombol tidak terpotong.

---

## 10. State wajib

Setiap halaman data minimal punya lima keadaan. Ini bukan bonus (R-27, C-4):

| Keadaan | Tampilan |
|---|---|
| Loading | `Table loading`, chip pakai skeleton bar |
| Kosong karena filter | "Tidak ada X yang cocok dengan filter" + tombol reset |
| Kosong karena belum ada data | `Empty` + CTA (Tambah / Impor) |
| Error | `Alert type="error"` + tombol "Coba lagi", `radius 10` |
| Terpotong | `Alert type="warning"` "Menampilkan 1.000 dari 1.247" + saran filter |

**Jangan tulis "belum ada data" saat query gagal.** Itu klaim tentang data yang tidak
diketahui. Bedakan `isError` dari "kosong".

---

## 11. Interaksi, URL, aksesibilitas

- **Filter dan tab hidup di URL**, bukan `useState`. Hasil filter bisa dibagikan dan tahan
  refresh.
- **Kunci parameter unik per daftar di halaman yang bertab.** Tab yang sudah dikunjungi
  tetap termount dan berbagi query string; dua codec yang sama-sama memiliki `q` membuat
  effect pemulihan filter satu tab menulis pencarian tab lain kembali ke URL, sehingga
  pencarian tidak bisa dihapus. Beri prefiks per tab (`prestasi_q`, `beasiswa_q`, `ruang_q`)
  dan kunci uji `VIEW_PARAMS` agar tidak pernah memuat `q`.
- Deep link: `?student=<id>` membuka drawer detail.
- Shortcut: `Ctrl+K` cari, `R` muat ulang, `P` privasi, `Ctrl+A` pilih semua, `?` palet.
  Blokir saat ada modal/drawer terbuka.
- **Mode privasi** menyamarkan nama, foto, kode registrasi, NISN. Foto tidak dimuat sama
  sekali (bukan hanya di-blur).
- Izin: `canWrite`/`canDelete` menyembunyikan seleksi baris, tombol tambah, dan aksi
  destruktif. Jangan merender tombol lalu menonaktifkannya tanpa penjelasan.
- Setiap kontrol punya nama aksesibel: tombol ikon pakai `aria-label`, gambar punya `alt`,
  form punya label terlihat.

---

## 12. Motion

- Easing `[0.22, 1, 0.36, 1]`.
- Entrance shell: `staggerChildren 0.06`, tiap item `0.2s`, fade-up `8px`.
- Durasi AntD dipercepat: `fast .08s`, `mid .12s`, `slow .16s`.
- Tidak ada parallax, tidak ada loop `infinite`, tidak ada animasi pada interior AntD.
- Semua hormat `prefers-reduced-motion` lewat `MotionConfig` di `providers.tsx`.

---

## 13. Checklist halaman baru

- [ ] Satu route + `?tab=`, judul di atas tab bar
- [ ] `PageHeader` menerima aksi via `useTabActions`, urutan: utilitas lalu primary
- [ ] Semua warna dari token, tanpa hex baru
- [ ] Skala tipografi mengikuti tabel §2
- [ ] Toolbar dipisah garis putus-putus, chip filter pil
- [ ] Tabel desktop + kartu mobile, kartu membawa pagination sendiri
- [ ] Lima keadaan lengkap; error tidak ditulis sebagai "kosong"
- [ ] Filter di URL, shortcut terdaftar di palet
- [ ] Izin `canWrite`/`canDelete` diterapkan
- [ ] Diuji 390px dan 768px tanpa overflow
- [ ] `tsc` bersih, eslint 0, test lulus

---

## 14. Galeri unggah massal (bulk foto)

Pola `PhotoModal` untuk mengunggah banyak berkas sekaligus lalu memetakannya ke entitas.

- **Ukuran modal**: `size="lg"` (680). Jangan pakai lebar khusus seperti 960: keadaan
  kosong hanya dropzone sehingga terlihat kosong, dan di 680 tiga kolom kartu tetap
  memberi ruang cukup untuk select santri.
- **Keadaan kosong**: satu dropzone besar (`UploadDropzone` + slot `action`) berisi judul,
  hint pencocokan, dan tombol "Pilih File Foto…". Di bawahnya satu baris bantuan: contoh
  nama file di kiri, format dan ukuran di kanan. Jangan menambah blok "belum ada foto"
  kedua.
- **Setelah ada berkas**: galeri kartu, 3 kolom di 768px ke atas, 1 kolom di ponsel. Foto
  rasio 4:3 `objectFit: cover`; kartu berisi nama file + titik status, kontrol pemetaan,
  dan keterangan status hanya bila perlu.
- **Status**: titik warna (hijau cocok/tersimpan, kuning belum cocok, merah duplikat/gagal)
  plus border kartu senada. Jangan memakai tag lebar per kartu.
- **Performa**: preview memakai thumbnail sekitar 480px JPEG 0.7 yang dibuat di canvas,
  bukan object URL file asli; file asli hanya untuk proses unggah. Semua object URL
  dicabut saat hapus, ganti, dan tutup, dan gambar memakai `loading="lazy"`.
- **Pagination**: baris pagination `sticky` di dasar body dengan latar solid supaya tidak
  terpotong; ukuran halaman memakai preset kelipatan 3 plus input angka bebas (3-200)
  yang di-commit saat Enter atau blur.
