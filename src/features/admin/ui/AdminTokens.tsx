import { ConfigProvider, type ThemeConfig } from 'antd'
import type { ReactNode } from 'react'

/**
 * Token khusus area admin. Sengaja disetel di sini, bukan di
 * `core/providers.tsx`, supaya 20+ halaman lain tidak ikut berubah.
 *
 * Bedanya dengan global hanya kerapatan dan permukaan: tabel admin lebih rapat
 * (banyak baris dipindai sekaligus), header tabel memakai bidang abu muda, dan
 * kartu AntD yang masih tersisa diberi padding lebih kecil agar serasi dengan
 * `Panel` yang baru.
 */
const adminTheme: ThemeConfig = {
  components: {
    Table: {
      // Header tabel berlatar abu muda, sama persis dengan halaman lain
      // (docs/UI-PATTERN.md §7 dan core/providers.tsx). Sebelumnya di sini
      // `transparent`, sehingga tabel admin jadi satu-satunya tempat header
      // menyatu dengan isi sementara halaman lain punya bidang pemisah.
      headerBg: '#f8fafc',
      // #475569, bukan #64748b: teks 11px di atas #f8fafc gagal kontras WCAG AA
      // pada abu yang lebih terang (R-25). Nilai ini sama dengan
      // docs/UI-PATTERN.md §7 dan index.css.
      headerColor: '#475569',
      headerSplitColor: 'transparent',
      // Kolom aktif-sort: header menyatu, sel tetap putih (lihat core/providers.tsx).
      headerSortActiveBg: '#f8fafc',
      bodySortBg: '#ffffff',
      // Hover header sortable sedikit lebih gelap, bukan putih: kalau hover
      // kembali ke `transparent`, kolom sortable terlihat kehilangan header
      // saat disorot.
      headerSortHoverBg: '#f1f5f9',
      cellPaddingBlock: 9,
      cellPaddingInline: 14,
      // Hampir semua tabel admin memakai size="small", dan AntD mengambil
      // padding dari token *SM* — bukan `cellPaddingInline` di atas. Default
      // *SM adalah paddingXS (8px), sehingga isi sel menempel 8px sementara
      // judul Panel 14px: isi tabel terlihat tidak sejajar dengan header-nya.
      cellPaddingInlineSM: 14,
      cellPaddingBlockSM: 9,
      // Header tabel menempel rapat ke tepi panel: sudut membulat AntD (8px)
      // membuat `thead` terlihat seperti kartu terpisah, bukan bagian dari
      // panel yang sudah membulat 14px. Panel sendiri yang mengatur kelengkung.
      headerBorderRadius: 0,
      rowHoverBg: '#f8fafc',
      // Baris terpilih memakai aksen indigo yang sama dengan sisa aplikasi.
      // Tanpa override, admin memakai token global secara tidak sengaja —
      // artinya perilakunya bergantung pada halaman lain, bukan keputusan.
      rowSelectedBg: '#eef2ff',
      rowSelectedHoverBg: '#e0e7ff',
      borderColor: '#eef2f7',
    },
    Card: { paddingLG: 16, headerFontSize: 14, headerHeight: 44 },
    Descriptions: { itemPaddingBottom: 6 },
    Tabs: { horizontalItemGutter: 24 },
    // Header modul matriks izin: bidang abu muda seperti referensi, bukan
    // putih polos yang menyatu dengan isi panel.
    Collapse: {
      headerBg: '#f8fafc',
      headerPadding: '8px 12px',
      contentPadding: '10px 12px',
      borderRadiusLG: 10,
    },
  },
}

export function AdminTokens({ children }: { children: ReactNode }) {
  return (
    <ConfigProvider theme={adminTheme}>
      {/* Kelas bantu area admin — hanya berlaku di dalam `/admin` supaya
          `index.css` global tidak ikut berubah. */}
      <style>{`
        .rm-module-header { background: #f8fafc; }
        .rm-module-header:hover { background: #f1f5f9; }
        .role-row:hover { background: #f8fafc; }
        /*
         * Header Panel: judul dan tombol aksi harus tetap SEBARIS. Dengan
         * flex-wrap, badge kecil seperti "Belum disimpan" mendorong tombol ke
         * baris baru dan header jadi dua tingkat. Di layar sempit barulah
         * dibiarkan membungkus, supaya tombol tidak meluber keluar panel.
         */
        .panel-header { flex-wrap: nowrap; }
        .panel-header > div:last-child { flex-wrap: nowrap; flex-shrink: 0; }
        @media (max-width: 640px) {
          .panel-header { flex-wrap: wrap; }
          .panel-header > div:last-child { flex-wrap: wrap; }
        }
        /*
         * Header Panel TIDAK diberi latar. Dulu ada kelas .panel-header--tint
         * dengan #f8fafc agar menyatu dengan thead tabel, tetapi itu membuat
         * bilah abu di puncak setiap panel sementara halaman lain memakai
         * Card berheader putih. Sekarang header panel putih: pemisahnya garis
         * 1px, bukan bidang warna. thead tabel tetap #f8fafc seperti seluruh
         * aplikasi (lihat core/providers.tsx).
         */
        /*
         * Ikon sorter tabel. AntD memberinya alfa 0.65 dari opacityLoading,
         * jadi nyaris tak terlihat sebelum header di-hover. Padahal kolom itu
         * memang bisa diurutkan dan itu harus terbaca tanpa hover (R-39).
         * Token headerIconColor tidak tersedia di v6, jadi diatur di sini.
         * Scoped ke tabel di dalam area admin, bukan index.css global.
         */
        .ant-table .ant-table-column-sorter { color: rgba(15, 23, 42, 0.45); }
        .ant-table th:hover .ant-table-column-sorter { color: rgba(15, 23, 42, 0.85); }
        .ant-table .ant-table-column-sorter-up.active,
        .ant-table .ant-table-column-sorter-down.active { color: #4f46e5; }
        /*
         * Baris role adalah <button> full-bleed. Dua hal membuat garisnya
         * terlihat tebal, dan keduanya harus ditangani sekaligus:
         * 1. outline fokus bawaan browser menggambar kotak 2px di sekeliling
         *    baris yang baru diklik (bukan border, tapi terlihat seperti border);
         * 2. UA default button memakai border 2px outset saat :active, yang
         *    menambah ketebalan sesaat setelah klik.
         * Fokus tetap terlihat (R-32) lewat ring inset 2px, bukan outline kotak.
         */
        .role-row { border: none; box-shadow: none; }
        .role-row:active { border: none; }
        .role-row:focus { outline: none; }
        .role-row:focus-visible {
          outline: none;
          box-shadow: inset 0 0 0 2px rgba(79, 70, 229, 0.45);
        }
      `}</style>
      {children}
    </ConfigProvider>
  )
}
