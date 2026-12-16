import { lazy, Suspense, type ReactNode } from 'react'
import { useFlag } from '../hooks/useFeatureFlags'
import { useMaintenanceMessage } from '../hooks/useAppSettings'

// Notice memakai antd (Result). Dimuat dinamis HANYA saat maintenance aktif,
// supaya halaman publik normal (terutama landing) tidak menyeret antd.
const MaintenanceNotice = lazy(() =>
  import('./MaintenanceNotice').then((m) => ({ default: m.MaintenanceNotice })),
)

function MaintenanceFallback({
  title,
  message,
  until,
}: {
  title: string
  message: string
  until: string | null
}) {
  return (
    <div
      role="alert"
      style={{
        maxWidth: 560,
        margin: '0 auto',
        padding: 24,
        textAlign: 'center',
        color: '#0f172a',
        fontFamily:
          "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
    >
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 16,
          margin: '0 auto 16px',
          display: 'grid',
          placeItems: 'center',
          background: '#fffbeb',
          color: '#f59e0b',
          fontSize: 26,
          fontWeight: 700,
        }}
        aria-hidden="true"
      >
        !
      </div>
      <h1 style={{ margin: '0 0 8px', fontSize: 22 }}>{title}</h1>
      <p style={{ margin: 0, color: '#475569', lineHeight: 1.6, whiteSpace: 'pre-line' }}>{message}</p>
      {until ? <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#64748b' }}>Perkiraan selesai: {until}</p> : null}
    </div>
  )
}

// Gate maintenance untuk route publik (/, /check, /verify). Beda dengan
// MaintenanceGate di MainLayout: di sini belum ada sesi/role, jadi halaman
// publik tertutup penuh saat flag aktif (fail-open bila query gagal).
// /login sengaja TIDAK digate: developer butuh bisa masuk saat maintenance
// untuk memperbaiki sistem. /suspension/:token juga tetap terbuka karena
// berisi surat resmi wali santri yang tidak boleh terputus.
export function PublicGate({ children }: { children: ReactNode }) {
  const maintenance = useFlag('system.maintenance', false)
  const { message, until, isLoading } = useMaintenanceMessage()

  if (maintenance) {
    if (isLoading) {
      // Spinner CSS, bukan antd Spin — landing tidak boleh mengunduh antd.
      return (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }} aria-label="Memuat">
          <span className="route-spinner" />
        </div>
      )
    }
    const title = 'Sistem Sedang dalam Pemeliharaan'
    return (
      <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24, background: '#f8fafc' }}>
        <Suspense fallback={<MaintenanceFallback title={title} message={message} until={until} />}>
          <MaintenanceNotice title={title} message={message} until={until} />
        </Suspense>
      </div>
    )
  }
  return <>{children}</>
}
