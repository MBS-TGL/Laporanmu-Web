import { useState } from 'react'
import { Alert, Button, Empty, Skeleton, Space, Tooltip, Typography, theme } from 'antd'
import { PlusOutlined, PrinterOutlined, ReloadOutlined } from '@ant-design/icons'
import { TabBar } from '../../../shared/components/TabBar'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { PositionCards } from '../components/PositionCards'
import { OrgChart } from '../components/OrgChart'
import type { StructureView } from '../organizationView'
import type { PositionAssignment, StaffPosition } from '../types'

interface StructureTabProps {
  positions: StaffPosition[]
  assignments: PositionAssignment[]
  academicYearName?: string
  loading: boolean
  error: unknown
  canWrite: boolean
  onRetry: () => void
  onAssign: (position: StaffPosition) => void
  onEdit: (assignment: PositionAssignment) => void
  onSetPrimary: (assignment: PositionAssignment) => void
  markingPrimary?: string | null
  onAddPosition: () => void
  onEditPosition: (position: StaffPosition) => void
  active?: boolean
  view?: StructureView
  onViewChange?: (view: StructureView) => void
  onPrintChart?: () => void
}

const VIEW_ITEMS = [
  { key: 'cards', label: 'Kartu Jabatan' },
  { key: 'chart', label: 'Bagan Hierarki' },
]

export function StructureTab({
  positions,
  assignments,
  academicYearName,
  loading,
  error,
  canWrite,
  onRetry,
  onAssign,
  onEdit,
  onSetPrimary,
  markingPrimary,
  onAddPosition,
  onEditPosition,
  active = true,
  view = 'cards',
  onViewChange,
  onPrintChart,
}: StructureTabProps) {
  const { token } = theme.useToken()
  const [visited, setVisited] = useState<string[]>([view])
  if (!visited.includes(view)) setVisited([...visited, view])

  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang">
        <Button
          aria-label="Muat ulang data struktur"
          icon={<ReloadOutlined spin={loading} />}
          onClick={onRetry}
        />
      </Tooltip>
      {onPrintChart && (
        <Button icon={<PrinterOutlined />} onClick={onPrintChart}>
          Cetak Bagan
        </Button>
      )}
      {canWrite && (
        <Button type="primary" icon={<PlusOutlined />} onClick={onAddPosition}>
          Tambah Jabatan
        </Button>
      )}
    </Space>,
  )

  if (error) {
    return (
      <div>
        {tabActions}
        <Alert
          type="error"
          showIcon
          message="Struktur organisasi gagal dimuat"
          description={(error as Error)?.message ?? 'Periksa koneksi lalu coba lagi.'}
          action={
            <Button icon={<ReloadOutlined />} onClick={onRetry}>
              Coba lagi
            </Button>
          }
          style={{ borderRadius: 10 }}
        />
      </div>
    )
  }

  if (loading) {
    return (
      <div>
        {tabActions}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: 12,
          }}
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              style={{
                border: `1px solid ${token.colorBorderSecondary}`,
                borderRadius: 12,
                padding: 14,
              }}
            >
              <Skeleton active paragraph={{ rows: 2 }} title={{ width: '50%' }} />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (positions.length === 0) {
    return (
      <div>
        {tabActions}
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Belum ada jabatan pada lembaga ini."
        >
          {canWrite && (
            <Button type="primary" icon={<PlusOutlined />} onClick={onAddPosition}>
              Tambah Jabatan
            </Button>
          )}
        </Empty>
      </div>
    )
  }

  return (
    <div>
      {tabActions}
      <TabBar
        variant="pill"
        idPrefix="org-structure"
        label="Tampilan struktur organisasi"
        items={VIEW_ITEMS.map((item) => ({
          ...item,
          panelId: `org-structure-panel-${item.key}`,
        }))}
        value={view}
        onChange={(key) => onViewChange?.(key as StructureView)}
      />
      {view === 'chart' && (
        <Typography.Text
          type="secondary"
          style={{ display: 'block', textAlign: 'right', fontSize: 12, marginBottom: 10 }}
        >
          Menampilkan alur koordinasi jalur kepesantrenan dan pendidikan
        </Typography.Text>
      )}
      {visited.includes('cards') && (
        <div
          role="tabpanel"
          id="org-structure-panel-cards"
          aria-labelledby="org-structure-tab-cards"
          hidden={view !== 'cards'}
          tabIndex={0}
        >
          <PositionCards
            positions={positions}
            assignments={assignments}
            academicYearName={academicYearName}
            canWrite={canWrite}
            onAssign={onAssign}
            onEdit={onEdit}
            onSetPrimary={onSetPrimary}
            markingPrimary={markingPrimary}
            onAddPosition={onAddPosition}
            onEditPosition={onEditPosition}
          />
        </div>
      )}
      {visited.includes('chart') && (
        <div
          role="tabpanel"
          id="org-structure-panel-chart"
          aria-labelledby="org-structure-tab-chart"
          hidden={view !== 'chart'}
          tabIndex={0}
        >
          <OrgChart positions={positions} assignments={assignments} />
        </div>
      )}
    </div>
  )
}
