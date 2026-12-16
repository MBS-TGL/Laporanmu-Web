import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const PUBLIC_TITLES: { path: string; title: string }[] = [
  { path: '/', title: 'Beranda' },
  { path: '/check', title: 'Cek Wali Santri' },
  { path: '/verify', title: 'Verifikasi Rapor' },
  { path: '/portal', title: 'Portal Santri' },
  { path: '/exam', title: 'Ujian CBT' },
  { path: '/survey', title: 'Angket Evaluasi' },
  { path: '/suspension', title: 'Surat Penggantungan' },
  { path: '/quran', title: "Al-Qur'an" },
]

/**
 * Judul tab browser mengikuti halaman aktif.
 * Prioritas: item sidebar dengan prefix terpanjang, lalu peta halaman publik.
 *
 * `navItems` diimpor DINAMIS hanya untuk route non-publik: modul itu menarik
 * 45 ikon @ant-design/icons, dan halaman publik (/check, /verify, /portal)
 * tidak perlu ikut mengunduhnya hanya untuk judul tab. Di route app modulnya
 * sudah termuat oleh Sidebar, jadi import-nya selesai seketika dari cache.
 */
export function useDocumentTitle() {
  const { pathname } = useLocation()

  useEffect(() => {
    if (pathname === '/') {
      document.title = 'Laporanmu'
      return
    }

    const publicMatch = PUBLIC_TITLES.filter(
      (entry) =>
        pathname === entry.path ||
        (entry.path !== '/' && pathname.startsWith(`${entry.path}/`)),
    ).sort((a, b) => b.path.length - a.path.length)[0]

    if (publicMatch) {
      document.title = `${publicMatch.title} · Laporanmu`
      return
    }

    let cancelled = false
    void import('../constants/navItems').then(({ DASHBOARD_ITEM, NAV_GROUPS }) => {
      if (cancelled) return
      const navMatch = [DASHBOARD_ITEM, ...NAV_GROUPS.flatMap((group) => group.items)]
        .filter((item) => pathname === item.to || pathname.startsWith(`${item.to}/`))
        .sort((a, b) => b.to.length - a.to.length)[0]
      document.title = navMatch ? `${navMatch.label} · Laporanmu` : 'Laporanmu'
    })
    return () => {
      cancelled = true
    }
  }, [pathname])
}
