import { Button, Popconfirm, Space, Tag, Tooltip, type TableColumnsType } from 'antd'
import { CoffeeOutlined, DeleteOutlined, EditOutlined } from '@ant-design/icons'
import { durationMinutes, slotClock } from '../slotMeta'
import type { TimeSlot } from '../types'

interface BuildSlotColumnsArgs {
  canWrite: boolean
  canDelete: boolean
  deleting: boolean
  actions: {
    onEdit: (slot: TimeSlot) => void
    onDelete: (slot: TimeSlot) => void
  }
  colors: { quaternary: string }
}

const noWrapHeader = () => ({ style: { whiteSpace: 'nowrap' as const } })

export function buildSlotColumns({
  canWrite,
  canDelete,
  deleting,
  actions,
  colors,
}: BuildSlotColumnsArgs): TableColumnsType<TimeSlot> {
  return [
    {
      title: 'Urutan',
      dataIndex: 'sort_order',
      key: 'sort_order',
      width: 84,
      onHeaderCell: noWrapHeader,
      render: (v: number) => <span style={{ fontWeight: 600 }}>{v}</span>,
    },
    {
      title: 'Nama Slot',
      dataIndex: 'name',
      key: 'name',
      onHeaderCell: noWrapHeader,
      render: (_, row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, whiteSpace: 'nowrap' }}>
          <span
            title={row.name}
            style={{
              fontWeight: 600,
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {row.name}
          </span>
          {row.is_break && (
            <Tag
              color="orange"
              icon={<CoffeeOutlined />}
              style={{ borderRadius: 6, marginInlineEnd: 0, flexShrink: 0 }}
            >
              Non-KBM
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Mulai',
      dataIndex: 'start_time',
      key: 'start_time',
      width: 90,
      onHeaderCell: noWrapHeader,
      render: (v: string) => <span style={{ whiteSpace: 'nowrap' }}>{slotClock(v)}</span>,
    },
    {
      title: 'Selesai',
      dataIndex: 'end_time',
      key: 'end_time',
      width: 90,
      onHeaderCell: noWrapHeader,
      render: (v: string) => <span style={{ whiteSpace: 'nowrap' }}>{slotClock(v)}</span>,
    },
    {
      title: 'Durasi',
      key: 'duration',
      width: 108,
      responsive: ['md'],
      onHeaderCell: noWrapHeader,
      render: (_, row) => (
        <span style={{ whiteSpace: 'nowrap' }}>
          {durationMinutes(row.start_time, row.end_time)} menit
        </span>
      ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 100,
      onHeaderCell: noWrapHeader,
      render: (_, row) =>
        canWrite || canDelete ? (
          <Space size={0}>
            {canWrite && (
              <Tooltip title="Edit">
                <Button
                  type="text"
                  icon={<EditOutlined />}
                  aria-label={`Edit slot ${row.name}`}
                  onClick={() => actions.onEdit(row)}
                />
              </Tooltip>
            )}
            {canDelete && (
              <Popconfirm
                title={`Hapus "${row.name}"?`}
                description="Slot akan ditandai terhapus (soft delete). Jadwal yang memakai slot ini tidak berubah."
                okText="Ya, Hapus"
                okButtonProps={{ danger: true, loading: deleting }}
                cancelText="Batal"
                onConfirm={() => actions.onDelete(row)}
              >
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label={`Hapus slot ${row.name}`}
                />
              </Popconfirm>
            )}
          </Space>
        ) : (
          <span style={{ color: colors.quaternary }}>-</span>
        ),
    },
  ]
}
