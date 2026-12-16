import { Button, Checkbox, Popconfirm, Tag } from 'antd'
import { CoffeeOutlined, DeleteOutlined, EditOutlined } from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { durationMinutes, slotClock } from '../slotMeta'
import type { TimeSlot } from '../types'

interface SlotListMobileProps {
  rows: TimeSlot[]
  loading: boolean
  emptyText: string
  canWrite: boolean
  canDelete: boolean
  selectedIds: string[]
  onToggleSelect: (id: string, checked: boolean) => void
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onEdit: (slot: TimeSlot) => void
  onDelete: (slot: TimeSlot) => void
  deleting: boolean
}

export function SlotListMobile({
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
}: SlotListMobileProps) {
  return (
    <CardList<TimeSlot>
      items={rows}
      flush
      getKey={(row) => row.id}
      loading={loading}
      emptyText={emptyText}
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(row) => (
        <CardRow
          title={row.name}
          meta={`#${row.sort_order}`}
          badge={
            row.is_break ? (
              <Tag color="orange" icon={<CoffeeOutlined />} style={{ borderRadius: 6 }}>
                Non-KBM
              </Tag>
            ) : undefined
          }
          fields={[
            { label: 'Mulai', value: slotClock(row.start_time) },
            { label: 'Selesai', value: slotClock(row.end_time) },
            { label: 'Durasi', value: `${durationMinutes(row.start_time, row.end_time)} menit` },
          ]}
          actions={
            <>
              {canWrite && (
                <Checkbox
                  checked={selectedIds.includes(row.id)}
                  onChange={(e) => onToggleSelect(row.id, e.target.checked)}
                  aria-label={`Pilih slot ${row.name}`}
                  style={{ minWidth: 44, height: 44, display: 'grid', placeItems: 'center' }}
                />
              )}
              {canWrite && (
                <Button
                  type="text"
                  icon={<EditOutlined />}
                  aria-label={`Edit slot ${row.name}`}
                  onClick={() => onEdit(row)}
                  style={{ minWidth: 44, height: 44 }}
                />
              )}
              {canDelete && (
                <Popconfirm
                  title={`Hapus "${row.name}"?`}
                  description="Slot akan ditandai terhapus (soft delete). Jadwal yang memakai slot ini tidak berubah."
                  okText="Ya, Hapus"
                  okButtonProps={{ danger: true, loading: deleting }}
                  cancelText="Batal"
                  onConfirm={() => onDelete(row)}
                >
                  <Button
                    type="text"
                    danger
                    icon={<DeleteOutlined />}
                    aria-label={`Hapus slot ${row.name}`}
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
