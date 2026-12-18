import type { ReactNode } from 'react'
import { Button, Empty } from 'antd'

export type PointFilter = 'all' | 'pos' | 'neg'

/**
 * Keadaan kosong bersama untuk tab drawer. Dipisah dari DetailBehaviorTab
 * supaya tab lain (Prestasi, Pengasuhan, Wafa, Riwayat Kelas) tidak ikut
 * menarik recharts hanya karena mengimpor komponen ini.
 */
export function TabEmpty({
  title,
  description,
  actionLabel,
  actionIcon,
  onAction,
}: {
  title: string
  description: string
  actionLabel?: string
  actionIcon?: ReactNode
  onAction?: () => void
}) {
  return (
    <div style={{ paddingTop: 56, textAlign: 'center' }}>
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={
          <span>
            <span style={{ display: 'block', fontSize: 15, fontWeight: 700, color: '#0f172a' }}>{title}</span>
            <span style={{ display: 'block', fontSize: 13.5, color: '#94a3b8', marginTop: 3 }}>{description}</span>
          </span>
        }
      >
        {actionLabel && onAction && (
          <Button type="primary" icon={actionIcon} onClick={onAction}>
            {actionLabel}
          </Button>
        )}
      </Empty>
    </div>
  )
}
