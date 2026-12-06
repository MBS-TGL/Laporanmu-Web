import { Grid, Tooltip, theme } from 'antd'
import type { ReactNode } from 'react'
import { WarningOutlined } from '@ant-design/icons'

export type MetricTone = 'default' | 'success' | 'warning' | 'error'

interface MetricTileProps {
  label: string
  value: ReactNode
  /** Keterangan kecil di kanan nilai, mis. "12 tabel". */
  hint?: ReactNode
  tone?: MetricTone
  loading?: boolean
  /**
   * Query sumber gagal. Ditampilkan berbeda dari nilai kosong: "–" tanpa
   * penanda bisa dibaca sebagai angka nol, padahal datanya tidak diketahui.
   */
  error?: boolean
  /** Alasan gagal, muncul sebagai tooltip pada penanda error. */
  errorText?: string
  onClick?: () => void
}

/**
 * Metrik tipografis ala mockup: label kecil di atas, angka besar di bawah.
 * Tanpa ikon kotak berwarna supaya satu layar tidak penuh blok warna (R-01).
 * `onClick` menjadikannya tombol; tanpa `onClick` tetap elemen statis sehingga
 * tidak lahir kontrol yang tampak bisa ditekan tapi mati (R-26).
 */
export function MetricTile({
  label,
  value,
  hint,
  tone = 'default',
  loading,
  error = false,
  errorText,
  onClick,
}: MetricTileProps) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  // Error menang atas tone: warna kuning/merah semantik hanya bermakna bila
  // angkanya diketahui. Saat gagal, satu-satunya pesan yang benar adalah
  // "data tidak tersedia".
  const resolvedTone: MetricTone = error ? 'warning' : tone

  const toneColor: Record<MetricTone, string> = {
    default: token.colorText,
    success: token.colorSuccess,
    warning: token.colorWarning,
    error: token.colorError,
  }

  const content = (
    <>
      <span style={{ fontSize: 12, lineHeight: 1.3, color: token.colorTextSecondary }}>{label}</span>
      <span
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 8,
          minWidth: 0,
        }}
      >
        <span
          style={{
            fontSize: isMobile ? 17 : 18,
            fontWeight: 700,
            lineHeight: 1.2,
            fontVariantNumeric: 'tabular-nums',
            color: toneColor[resolvedTone],
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
          }}
        >
          {loading ? (
            <span
              aria-hidden="true"
              style={{
                display: 'inline-block',
                width: 44,
                height: 16,
                borderRadius: 4,
                background: token.colorFillSecondary,
                animation: 'ant-skeleton-loading 1.4s ease infinite',
              }}
            />
          ) : error ? (
            <>
              <WarningOutlined aria-hidden="true" style={{ fontSize: 13 }} />
              <span style={{ fontSize: 13, fontWeight: 600 }}>Gagal dimuat</span>
            </>
          ) : (
            value
          )}
        </span>
        {hint && !error ? (
          <span
            style={{
              fontSize: 11.5,
              color: token.colorTextTertiary,
              whiteSpace: 'nowrap',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {hint}
          </span>
        ) : null}
      </span>
    </>
  )

  const shared = {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 2,
    minWidth: 0,
    minHeight: isMobile ? 44 : undefined,
    // 8/12: satu strip ramping, bukan kartu. Empat metrik ringkas cukup
    // dibaca sebagai satu baris, dan tinggi 56px menjaga seluruh strip
    // muat tanpa menggeser konten lain.
    padding: isMobile ? '7px 10px' : '8px 12px',
    borderRadius: 10,
    border: `1px solid ${token.colorBorderSecondary}`,
    background: token.colorBgContainer,
    textAlign: 'left' as const,
    font: 'inherit',
  }

  const body = error && errorText ? (
    <Tooltip title={errorText}>
      <span role="status" aria-label={`${label}: gagal dimuat`} style={{ display: 'block' }}>
        {content}
      </span>
    </Tooltip>
  ) : (
    content
  )

  if (!onClick) {
    return <div style={shared}>{body}</div>
  }

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={(event) => {
        event.currentTarget.style.borderColor = token.colorPrimaryBorder
      }}
      onMouseLeave={(event) => {
        event.currentTarget.style.borderColor = token.colorBorderSecondary
      }}
      style={{ ...shared, cursor: 'pointer', transition: 'border-color .15s' }}
    >
      {body}
    </button>
  )
}
