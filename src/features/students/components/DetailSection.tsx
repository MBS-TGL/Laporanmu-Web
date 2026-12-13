import type { ReactNode } from 'react'
import { Divider } from 'antd'

/** Judul section drawer detail, sejajar dengan DetailInfoTab santri. */
export function SectionTitle({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <Divider
      titlePlacement="left"
      orientationMargin={0}
      style={{ margin: '24px 0 14px', borderColor: '#eef2f7' }}
    >
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 14.5, fontWeight: 700, color: '#0f172a' }}>{children}</span>
        {extra}
      </span>
    </Divider>
  )
}

/** Pasangan label-nilai dua kolom di dalam drawer detail. */
export function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: '#94a3b8', marginBottom: 3 }}>{label}</div>
      <div style={{ fontSize: 14.5, fontWeight: 500, color: '#0f172a' }}>{children}</div>
    </div>
  )
}
