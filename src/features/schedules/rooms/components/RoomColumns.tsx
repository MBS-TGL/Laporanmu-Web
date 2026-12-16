import { Button, Popconfirm, Space, Tag, Tooltip, type TableColumnsType } from 'antd'
import { CheckCircleOutlined, DeleteOutlined, EditOutlined } from '@ant-design/icons'
import type { Room } from '../types'

interface BuildRoomColumnsArgs {
  canWrite: boolean
  canDelete: boolean
  page: number
  pageSize: number
  deleting: boolean
  actions: {
    onEdit: (room: Room) => void
    onDelete: (room: Room) => void
  }
  colors: { tertiary: string; quaternary: string }
}

const noWrapHeader = () => ({ style: { whiteSpace: 'nowrap' as const } })

export function buildRoomColumns({
  canWrite,
  canDelete,
  page,
  pageSize,
  deleting,
  actions,
  colors,
}: BuildRoomColumnsArgs): TableColumnsType<Room> {
  return [
    {
      title: 'No',
      key: 'no',
      width: 52,
      align: 'center',
      onHeaderCell: noWrapHeader,
      render: (_, __, index) => (
        <span style={{ fontVariantNumeric: 'tabular-nums', color: colors.tertiary }}>
          {(page - 1) * pageSize + index + 1}
        </span>
      ),
    },
    {
      title: 'Nama Ruang',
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
          {row.code && (
            <Tag style={{ borderRadius: 6, marginInlineEnd: 0, flexShrink: 0 }}>{row.code}</Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Kapasitas',
      dataIndex: 'capacity',
      key: 'capacity',
      width: 110,
      responsive: ['md'],
      onHeaderCell: noWrapHeader,
      render: (v: number | null) => (
        <span style={{ whiteSpace: 'nowrap' }}>{v ? `${v} orang` : '-'}</span>
      ),
    },
    {
      title: 'Keterangan',
      dataIndex: 'notes',
      key: 'notes',
      width: 200,
      responsive: ['lg'],
      onHeaderCell: noWrapHeader,
      render: (v: string | null) => (
        <span
          title={v ?? undefined}
          style={{
            display: 'block',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {v || '-'}
        </span>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'is_active',
      key: 'is_active',
      width: 110,
      onHeaderCell: noWrapHeader,
      render: (v: boolean) =>
        v ? (
          <Tag color="green" icon={<CheckCircleOutlined />} style={{ borderRadius: 6 }}>
            Aktif
          </Tag>
        ) : (
          <Tag color="default" style={{ borderRadius: 6 }}>
            Nonaktif
          </Tag>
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
                  aria-label={`Edit ruang ${row.name}`}
                  onClick={() => actions.onEdit(row)}
                />
              </Tooltip>
            )}
            {canDelete && (
              <Popconfirm
                title={`Hapus "${row.name}"?`}
                description="Ruang akan ditandai terhapus (soft delete). Jadwal lama yang memakai namanya tidak berubah."
                okText="Ya, Hapus"
                okButtonProps={{ danger: true, loading: deleting }}
                cancelText="Batal"
                onConfirm={() => actions.onDelete(row)}
              >
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label={`Hapus ruang ${row.name}`}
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
