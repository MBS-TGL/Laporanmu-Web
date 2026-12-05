import { Grid, theme } from 'antd'
import type { ReactNode } from 'react'

export type MetricTone = 'default' | 'success' | 'warning' | 'error'

interface MetricTileProps {
  label: string
  value: ReactNode
  /** Keterangan kecil di kanan nilai, mis. "12 tabel". */
  hint?: ReactNode
  tone?: MetricTone
  loading?: boolean
  onClick?: () => void
}

/**
 * Metrik tipografis ala mockup: label kecil di atas, angka besar di bawah.
 * Tanpa ikon kotak berwarna supaya satu layar tidak penuh blok warna (R-01).
 * `onClick` menjadikannya tombol; tanpa `onClick` tetap elemen statis sehingga
 * tidak lahir kontrol yang tampak bisa ditekan tapi mati (R-26).
 */
export function MetricTile({ label, value, hint, tone = 'default', loading, onClick }: MetricTileProps) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const toneColor: Record<MetricTone, string> = {
    default: token.colorText,
    success: token.colorSuccess,
    warning: token.colorWarning,
    error: token.colorError,
  }

  const content = (
    <>
      <span style={{ fontSize: 12.5, lineHeight: 1.4, color: token.colorTextSecondary }}>{label}</span>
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
            fontSize: isMobile ? 18 : 19,
            fontWeight: 700,
            lineHeight: 1.25,
            fontVariantNumeric: 'tabular-nums',
            color: toneColor[tone],
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {loading ? (
            <span
              aria-hidden="true"
              style={{
                display: 'inline-block',
                width: 44,
                height: 18,
                borderRadius: 4,
                background: token.colorFillSecondary,
                animation: 'ant-skeleton-loading 1.4s ease infinite',
              }}
            />
          ) : (
            value
          )}
        </span>
        {hint ? (
          <span
            style={{
              fontSize: 12,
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
    gap: 4,
    minWidth: 0,
    minHeight: isMobile ? 44 : undefined,
    padding: isMobile ? '9px 11px' : '10px 12px',
    borderRadius: 12,
    border: `1px solid ${token.colorBorderSecondary}`,
    background: token.colorBgContainer,
    textAlign: 'left' as const,
    font: 'inherit',
  }

  if (!onClick) {
    return <div style={shared}>{content}</div>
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
      {content}
    </button>
  )
}
