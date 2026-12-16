import { useEffect, type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import dayjs from 'dayjs'
import 'dayjs/locale/id'
import { queryClient } from './queryClient'

// TIDAK ada antd di sini. Theme/ConfigProvider/App hidup di AntdBoundary yang
// diimpor lazy per-route, supaya landing page ("/") tidak mengunduh antd
// (~220 KB gz) hanya untuk halaman statis.

// Seluruh copy UI berbahasa Indonesia, jadi format tanggal juga harus Indonesia.
// Tanpa ini `dayjs().format('MMMM')` mencetak "May" di tengah dokumen resmi.
dayjs.locale('id')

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
      <AuthListener />
      {children}
    </QueryClientProvider>
  )
}
