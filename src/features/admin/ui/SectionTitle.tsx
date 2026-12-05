import { theme } from 'antd'
import type { ReactNode } from 'react'

interface SectionTitleProps {
  title: ReactNode
  description?: ReactNode
  extra?: ReactNode
}

/**
 * Judul bagian di dalam tab, dipakai saat konten perlu dipisah tanpa
 * menambah kartu baru. Ukuran mengikuti hierarki: lebih kecil dari judul
 * halaman, lebih besar dari label.
 */
export function SectionTitle({ title, description, extra }: SectionTitleProps) {
  const { token } = theme.useToken()
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: 8,
        marginBottom: 10,
      }}
    >
      <div style={{ minWidth: 0 }}>
        <h2 style={{ margin: 0, fontSize: 14.5, fontWeight: 600, color: token.colorText }}>{title}</h2>
        {description ? (
          <p style={{ margin: '2px 0 0', fontSize: 12.5, color: token.colorTextSecondary }}>{description}</p>
        ) : null}
      </div>
      {extra ? <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{extra}</div> : null}
    </div>
  )
}
