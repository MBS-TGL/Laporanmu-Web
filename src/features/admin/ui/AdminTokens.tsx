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
      headerBg: '#f8fafc',
      headerColor: '#64748b',
      headerSplitColor: 'transparent',
      headerSortHoverBg: '#f1f5f9',
      cellPaddingBlock: 10,
      cellPaddingInline: 14,
      // Hampir semua tabel admin memakai size="small", dan AntD mengambil
      // padding dari token *SM* — bukan `cellPaddingInline` di atas. Default
      // *SM adalah paddingXS (8px), sehingga isi sel menempel 8px sementara
      // judul Panel 14px: isi tabel terlihat tidak sejajar dengan header-nya.
      cellPaddingInlineSM: 14,
      cellPaddingBlockSM: 10,
      // Header tabel menempel rapat ke tepi panel: sudut membulat AntD (8px)
      // membuat `thead` terlihat seperti kartu terpisah, bukan bagian dari
      // panel yang sudah membulat 14px. Panel sendiri yang mengatur kelengkung.
      headerBorderRadius: 0,
      rowHoverBg: '#f8fafc',
      borderColor: '#eef2f7',
    },
    Card: { paddingLG: 16, headerFontSize: 14, headerHeight: 44 },
    Descriptions: { itemPaddingBottom: 8 },
    Tabs: { horizontalItemGutter: 24 },
    // Header modul matriks izin: bidang abu muda seperti referensi, bukan
    // putih polos yang menyatu dengan isi panel.
    Collapse: {
      headerBg: '#f8fafc',
      headerPadding: '8px 14px',
      contentPadding: '10px 14px',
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
         * Header & footer Panel memakai warna yang SAMA PERSIS dengan thead
         * tabel (headerBg: #f8fafc). Kalau berbeda walau satu tingkat, garis
         * batas di antara keduanya terbaca sebagai sambungan dua elemen —
         * padahal maksudnya satu bidang. Token AntD colorFillQuaternary
         * (alfa 2% di atas putih) tidak sama dengan #f8fafc, jadi nilainya
         * disamakan di sini, bukan memakai token.
         */
        .panel-header--tint { background: #f8fafc; }
        .panel-footer--tint { background: #f8fafc; }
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
