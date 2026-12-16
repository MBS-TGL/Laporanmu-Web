import type { ReactNode } from 'react'
import { App, ConfigProvider, type ThemeConfig } from 'antd'
import idID from 'antd/locale/id_ID'

// Design system: palet & tipografi konsisten (indigo + slate, Plus Jakarta Sans).
// Dipindah ke sini (bukan providers) agar landing page tidak ikut mengunduh antd:
// boundary ini diimpor lazy oleh router untuk semua route selain "/".
const themeConfig: ThemeConfig = {
  token: {
    colorPrimary: '#4f46e5',
    colorInfo: '#4f46e5',
    colorSuccess: '#10b981',
    colorWarning: '#f59e0b',
    colorError: '#ef4444',
    colorBgLayout: '#f8fafc',
    colorText: '#0f172a',
    colorTextSecondary: '#475569',
    colorTextTertiary: '#64748b',
    colorBorder: '#e2e8f0',
    colorBorderSecondary: '#eef2f7',
    borderRadius: 10,
    borderRadiusLG: 14,
    controlHeight: 40,
    // Animasi lebih cepat dari bawaan antd (0.2s/0.3s) agar klik terasa responsif
    motionDurationFast: '0.08s',
    motionDurationMid: '0.12s',
    motionDurationSlow: '0.16s',
    fontFamily:
      "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  components: {
    Table: {
      // Header tabel berlatar abu tipis (#f8fafc) sesuai UI-PATTERN §7.
      headerBg: '#f8fafc',
      headerColor: '#475569',
      headerSplitColor: 'transparent',
      // Kolom terurut tidak punya bidang sendiri; pembeda cukup ikon panah.
      headerSortActiveBg: '#f8fafc',
      bodySortBg: '#ffffff',
      headerSortHoverBg: '#f1f5f9',
      cellPaddingBlock: 13,
      rowHoverBg: '#f8fafc',
      rowSelectedBg: '#eef2ff',
      rowSelectedHoverBg: '#e0e7ff',
      borderColor: '#eef2f7',
    },
    Form: {
      labelColor: '#334155',
      verticalLabelPadding: '0 0 6px',
    },
    Button: {
      fontWeight: 500,
      primaryShadow: '0 1px 2px rgba(79, 70, 229, 0.28)',
      defaultShadow: '0 1px 2px rgba(15, 23, 42, 0.06)',
    },
    Card: { paddingLG: 20 },
    Modal: { titleFontSize: 17 },
    Statistic: { contentFontSize: 28, titleFontSize: 13 },
    Segmented: { trackBg: '#f1f5f9', itemSelectedBg: '#ffffff' },
  },
}

/**
 * Pembungkus antd untuk semua route KECUALI landing.
 *
 * `App` memberi konteks message/modal/notification yang dipakai halaman.
 * `modal.centered` menaruh semua modal (termasuk modal.confirm imperatif)
 * di tengah viewport, bukan per pemanggilan.
 */
export function AntdBoundary({ children }: { children: ReactNode }) {
  return (
    <ConfigProvider locale={idID} theme={themeConfig} modal={{ centered: true }}>
      <App>{children}</App>
    </ConfigProvider>
  )
}
