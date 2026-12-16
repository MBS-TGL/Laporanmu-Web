import { Button, Checkbox, Popconfirm, Tag } from 'antd'
import { DeleteOutlined, EditOutlined } from '@ant-design/icons'
import { CardList, CardRow } from '../../../../shared/components/CardList'
import type { Room } from '../types'

interface RoomListMobileProps {
  rows: Room[]
  loading: boolean
  emptyText: string
  canWrite: boolean
  canDelete: boolean
  selectedIds: string[]
  onToggleSelect: (id: string, checked: boolean) => void
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onEdit: (room: Room) => void
  onDelete: (room: Room) => void
  deleting: boolean
}

export function RoomListMobile({
  rows,
  loading,
  emptyText,
  canWrite,
  canDelete,
  selectedIds,
  onToggleSelect,
  page,
  pageSize,
  onPageChange,
  onEdit,
  onDelete,
  deleting,
}: RoomListMobileProps) {
  return (
    <CardList<Room>
      items={rows}
      flush
      getKey={(row) => row.id}
      loading={loading}
      emptyText={emptyText}
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(row) => (
        <CardRow
          title={row.name}
          badge={
            <>
              {row.code && <Tag style={{ borderRadius: 6 }}>{row.code}</Tag>}
              {row.is_active ? (
                <Tag color="green" style={{ borderRadius: 6 }}>
                  Aktif
                </Tag>
              ) : (
                <Tag style={{ borderRadius: 6 }}>Nonaktif</Tag>
              )}
            </>
          }
          fields={[
            { label: 'Kapasitas', value: row.capacity ? `${row.capacity} orang` : '-' },
            { label: 'Keterangan', value: row.notes || '-' },
          ]}
          actions={
            <>
              {canWrite && (
                <Checkbox
                  checked={selectedIds.includes(row.id)}
                  onChange={(e) => onToggleSelect(row.id, e.target.checked)}
                  aria-label={`Pilih ruang ${row.name}`}
                  style={{ minWidth: 44, height: 44, display: 'grid', placeItems: 'center' }}
                />
              )}
              {canWrite && (
                <Button
                  type="text"
                  icon={<EditOutlined />}
                  aria-label={`Edit ruang ${row.name}`}
                  onClick={() => onEdit(row)}
                  style={{ minWidth: 44, height: 44 }}
                />
              )}
              {canDelete && (
                <Popconfirm
                  title={`Hapus "${row.name}"?`}
                  description="Ruang akan ditandai terhapus (soft delete). Jadwal lama yang memakai namanya tidak berubah."
                  okText="Ya, Hapus"
                  okButtonProps={{ danger: true, loading: deleting }}
                  cancelText="Batal"
                  onConfirm={() => onDelete(row)}
                >
                  <Button
                    type="text"
                    danger
                    icon={<DeleteOutlined />}
                    aria-label={`Hapus ruang ${row.name}`}
                    style={{ minWidth: 44, height: 44 }}
                  />
                </Popconfirm>
              )}
            </>
          }
        />
      )}
    />
  )
}
