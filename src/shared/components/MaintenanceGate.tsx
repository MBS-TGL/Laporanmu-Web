import { Spin } from 'antd'
import { motion } from 'motion/react'
import { useLocation, useOutlet } from 'react-router-dom'
import { useFlag } from '../hooks/useFeatureFlags'
import { useProfile } from '../hooks/useProfile'
import { useMaintenanceMessage } from '../hooks/useAppSettings'
import { routeEnter } from '../motion'
import { MaintenanceNotice } from './MaintenanceNotice'

// Pintu maintenance: saat flag system.maintenance aktif, semua role
// kecuali developer dilayar penuh pesan pemeliharaan. Fail-open —
// kalau query flag gagal, aplikasi tetap terbuka.
// Sekaligus titik transisi route dashboard: key pathname (?tab= tidak ikut —
// search tidak mengganti key). Sengaja TANPA AnimatePresence mode="wait":
// mode itu menahan mount halaman tujuan selama 120 ms animasi keluar,
// sehingga setiap navigasi terasa lebih lambat.
export function MaintenanceGate() {
  const maintenance = useFlag('system.maintenance', false)
  const { role, isLoading } = useProfile()
  const { message, until } = useMaintenanceMessage()
  const outlet = useOutlet()
  const location = useLocation()

  if (isLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}>
        <Spin size="large" />
      </div>
    )
  }

  if (maintenance && role !== 'developer') {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '60vh', padding: 24 }}>
        <MaintenanceNotice title="Sistem Sedang dalam Pemeliharaan" message={message} until={until} />
      </div>
    )
  }

  return (
    <motion.div
      key={location.pathname}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: routeEnter }}
    >
      {outlet}
    </motion.div>
  )
}
