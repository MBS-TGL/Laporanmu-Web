import { Component, useState, type CSSProperties, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
  componentStack: string
}

/**
 * Error boundary per-route — mencegah layar kosong saat render halaman
 * atau lazy chunk gagal dimuat (mis. setelah deploy versi baru).
 * Chunk lama yang hilang → muat ulang otomatis sekali.
 *
 * Sengaja TIDAK memakai antd / ikon / useProfile: boundary ini ada di entry
 * (membungkus App di main.tsx) dan statis dari router. Menarik komponen UI
 * atau klien Supabase dari sini akan menggandakan dependensi di load pertama.
 * Pengguna non-developer mendapat halaman bersih; detail teknis hanya di DEV.
 */
const CHUNK_FAILED = /dynamically imported module|importing a module script|failed to fetch dynamically/i

const palette = {
  bg: '#f8fafc',
  surface: '#ffffff',
  border: '#e2e8f0',
  text: '#0f172a',
  muted: '#475569',
  primary: '#4f46e5',
  dangerBg: '#fef2f2',
  danger: '#dc2626',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
}

const buttonBase: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  height: 40,
  padding: '0 16px',
  borderRadius: 10,
  border: `1px solid ${palette.border}`,
  background: palette.surface,
  color: palette.text,
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
  fontFamily: 'inherit',
}

function CleanFallback() {
  return (
    <div
      role="alert"
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: palette.bg,
        padding: 24,
        textAlign: 'center',
        fontFamily:
          "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
    >
      <div style={{ width: '100%', maxWidth: 520 }}>
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            margin: '0 auto 16px',
            display: 'grid',
            placeItems: 'center',
            background: palette.dangerBg,
            color: palette.danger,
            fontSize: 26,
            fontWeight: 700,
          }}
          aria-hidden="true"
        >
          !
        </div>
        <h1 style={{ margin: '0 0 8px', fontSize: 22, letterSpacing: '-0.02em', color: palette.text }}>
          Halaman tidak dapat ditampilkan
        </h1>
        <p style={{ margin: '0 0 24px', color: palette.muted, lineHeight: 1.6 }}>
          Terjadi gangguan saat memuat halaman ini. Coba muat ulang. Jika masih berlanjut, hubungi
          administrator sekolah.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ ...buttonBase, background: palette.primary, borderColor: palette.primary, color: '#fff' }}
          >
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={() => window.location.assign('/')}
            style={buttonBase}
          >
            Kembali ke Beranda
          </button>
        </div>
      </div>
    </div>
  )
}

function DevFallback({
  error,
  componentStack,
  onReset,
}: {
  error: Error
  componentStack: string
  onReset: () => void
}) {
  const [copied, setCopied] = useState(false)

  const details = [
    `Pesan: ${error.message}`,
    `Nama error: ${error.name}`,
    `Halaman: ${typeof window !== 'undefined' ? window.location.href : '-'}`,
    `Waktu: ${new Date().toISOString()}`,
    `User agent: ${typeof navigator !== 'undefined' ? navigator.userAgent : '-'}`,
    '',
    'Stack:',
    error.stack ?? '(tidak tersedia)',
    '',
    'Component stack:',
    componentStack || '(tidak tersedia)',
  ].join('\n')

  const copyDetails = async () => {
    try {
      await navigator.clipboard.writeText(details)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard diblokir browser: biarkan pengguna memilih teks manual.
    }
  }

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: 24, fontFamily: 'inherit' }}>
      <h1 style={{ margin: '0 0 4px', fontSize: 22, color: palette.text }}>Halaman gagal dirender</h1>
      <p style={{ margin: '0 0 16px', color: palette.muted, fontSize: 14 }}>
        Detail teknis ini hanya tampil untuk developer.
      </p>
      <div
        style={{
          display: 'inline-block',
          marginBottom: 12,
          padding: '4px 8px',
          borderRadius: 6,
          background: palette.dangerBg,
          color: palette.danger,
          fontSize: 12,
          fontWeight: 600,
        }}
      >
        {error.name || 'Error'}
      </div>
      <pre
        style={{
          margin: '0 0 16px',
          padding: 16,
          background: palette.surface,
          border: `1px solid ${palette.border}`,
          borderRadius: 10,
          fontSize: 12,
          lineHeight: 1.55,
          fontFamily: palette.mono,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          overflow: 'auto',
          maxHeight: 360,
          color: palette.text,
        }}
      >
        {details}
      </pre>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button
          type="button"
          onClick={onReset}
          style={{ ...buttonBase, background: palette.primary, borderColor: palette.primary, color: '#fff' }}
        >
          Coba Lagi
        </button>
        <button
          type="button"
          onClick={() => void copyDetails()}
          disabled={!navigator.clipboard}
          style={buttonBase}
        >
          {copied ? 'Tersalin' : 'Salin Detail'}
        </button>
        <button type="button" onClick={() => window.location.reload()} style={buttonBase}>
          Muat Ulang
        </button>
        <button type="button" onClick={() => window.location.assign('/')} style={buttonBase}>
          Beranda
        </button>
      </div>
    </div>
  )
}

function ErrorFallback({
  error,
  componentStack,
  onReset,
}: {
  error: Error
  componentStack: string
  onReset: () => void
}) {
  // Developer (mode dev lokal) melihat detail teknis; pengguna lain tidak.
  if (!import.meta.env.DEV) return <CleanFallback />
  return <DevFallback error={error} componentStack={componentStack} onReset={onReset} />
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, componentStack: '' }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Chunk gagal dimuat (deploy baru) — muat ulang sekali per sesi
    if (CHUNK_FAILED.test(error.message) && !sessionStorage.getItem('laporanmu_chunk_reloaded')) {
      sessionStorage.setItem('laporanmu_chunk_reloaded', '1')
      window.location.reload()
      return
    }
    this.setState({ componentStack: info.componentStack ?? '' })
    console.error('Route error:', error, info.componentStack)
  }

  render() {
    const { error, componentStack } = this.state
    if (!error) return this.props.children

    return (
      <ErrorFallback
        error={error}
        componentStack={componentStack}
        onReset={() => this.setState({ error: null, componentStack: '' })}
      />
    )
  }
}
