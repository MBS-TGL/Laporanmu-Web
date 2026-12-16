import { useEffect, type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { App, ConfigProvider, type ThemeConfig } from 'antd'
import idID from 'antd/locale/id_ID'
import dayjs from 'dayjs'
import 'dayjs/locale/id'
import { queryClient } from './queryClient'

// Seluruh copy UI berbahasa Indonesia, jadi format tanggal juga harus Indonesia.
// Tanpa ini `dayjs().format('MMMM')` mencetak "May" di tengah dokumen resmi.
// antd sudah memakai locale id_ID; dayjs punya pengaturan sendiri.
dayjs.locale('id')

// Design system: palet & tipografi konsisten (indigo + slate, Plus Jakarta Sans)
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
      // Header tabel berlatar abu tipis (#f8fafc) sesuai UI-PATTERN §7, dengan
      // teks #475569. Sebelumnya `transparent` (putih) supaya header menyatu
      // dengan kartu, tetapi hasilnya header tenggelam: kolom jadi sulit
      // dipindai dan batas judul tabel tidak terbaca. Latar abu + garis bawah
      // tipis memberi satu bidang pemisah tanpa terasa seperti bilah terpisah.
      headerBg: '#f8fafc',
      headerColor: '#475569',
      headerSplitColor: 'transparent',
      // Kolom yang sedang di-sort tidak boleh punya bidang sendiri: AntD
      // memakai `headerSortActiveBg` untuk th dan `bodySortBg` untuk seluruh sel
      // kolom itu, keduanya default `colorFillAlter` (lebih gelap). Header
      // disamakan dengan `headerBg`; sel disamakan dengan latar baris biasa
      // (putih), karena UI-PATTERN §7 hanya mengenal hover/selected, bukan tint
      // kolom terurut. Yang membedakan cukup ikon panah.
      headerSortActiveBg: '#f8fafc',
      bodySortBg: '#ffffff',
      // Hover header sortable dibuat sedikit lebih gelap agar tetap terbaca
      // sebagai header, bukan berubah jadi putih saat disorot.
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

function AuthListener() {
  useEffect(() => {
    // Dinamis: jangan tarik supabase-js ke entry (halaman / hanya butuh flag
    // maintenance, bukan klien auth). Setelah sekali dimuat, modulnya di-cache.
    let cancelled = false
    let unsubscribe: (() => void) | undefined
    void import('../lib/supabase').then(({ supabase }) => {
      if (cancelled) return
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(() => {
        void queryClient.invalidateQueries({ queryKey: ['session'] })
        void queryClient.invalidateQueries({ queryKey: ['profile'] })
      })
      unsubscribe = () => subscription.unsubscribe()
    })
    return () => {
      cancelled = true
      unsubscribe?.()
    }
  }, [])

  return null
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      {/* modal.centered: default antd menambatkan modal di top 100px. Semua modal
          (termasuk modal.confirm imperatif) center di sini, bukan per pemanggilan. */}
      <ConfigProvider locale={idID} theme={themeConfig} modal={{ centered: true }}>
        <App>
          <AuthListener />
          {children}
        </App>
      </ConfigProvider>
    </QueryClientProvider>
  )
}
