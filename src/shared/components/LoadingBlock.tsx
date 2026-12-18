import type { CSSProperties } from 'react'

interface LoadingBlockProps {
  /** Tinggi minimum area loading. Default mengisi area konten (bukan hanya padding atas). */
  minHeight?: number | string
  padding?: number
  label?: string
  style?: CSSProperties
}

/**
 * Satu-satunya fallback loading spinner (route, tab, panel). Center dua arah
 * dengan tinggi minimum agar tidak menempel di atas dan tidak menggeser layout.
 */
export function LoadingBlock({
  minHeight = 'calc(100dvh - 140px)',
  padding = 24,
  label = 'Memuat',
  style,
}: LoadingBlockProps) {
  return (
    <div
      className="loading-block"
      role="status"
      aria-live="polite"
      aria-label={label}
      style={{ minHeight, padding, ...style }}
    >
      <span className="route-spinner" />
    </div>
  )
}
