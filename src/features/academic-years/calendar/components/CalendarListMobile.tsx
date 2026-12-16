import { Button, Popconfirm, Tag } from 'antd'
import { DeleteOutlined, EditOutlined } from '@ant-design/icons'
import { CardList, CardRow } from '../../../../shared/components/CardList'
import { formatYearDate } from '../../yearMeta'
import { CATEGORY_META, impactLabel, timeRangeLabel } from '../calendarMeta'
import type { CalendarEvent } from '../types'

interface CalendarListMobileProps {
  rows: CalendarEvent[]
  loading: boolean
  emptyText: string
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  canWrite: boolean
  canDelete: boolean
  deleting: boolean
  onEdit: (event: CalendarEvent) => void
  onDelete: (event: CalendarEvent) => void
}

export function CalendarListMobile({
  rows,
  loading,
  emptyText,
  page,
  pageSize,
  onPageChange,
  canWrite,
  canDelete,
  deleting,
  onEdit,
  onDelete,
}: CalendarListMobileProps) {
  return (
    <CardList<CalendarEvent>
      items={rows}
      flush
      getKey={(row) => row.id}
      loading={loading}
      emptyText={emptyText}
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(row) => {
        const time = timeRangeLabel(row.start_time, row.end_time)
        return (
          <CardRow
            title={row.title}
            badge={
              <Tag color={CATEGORY_META[row.category].tagColor} style={{ borderRadius: 6 }}>
                {CATEGORY_META[row.category].label}
              </Tag>
            }
            fields={[
              {
                label: 'Tanggal',
                value:
                  row.start_date === row.end_date
                    ? formatYearDate(row.start_date)
                    : `${formatYearDate(row.start_date)} - ${formatYearDate(row.end_date)}`,
              },
              ...(time ? [{ label: 'Waktu', value: time }] : []),
              { label: 'Dampak', value: impactLabel(row.impact, row.category) },
              ...(row.target_level !== 'ALL'
                ? [{ label: 'Sasaran', value: `Jenjang ${row.target_level}` }]
                : []),
              ...(row.location ? [{ label: 'Lokasi', value: row.location }] : []),
            ]}
            actions={
              <>
                {canWrite && (
                  <Button
                    type="text"
                    icon={<EditOutlined />}
                    aria-label={`Edit agenda ${row.title}`}
                    onClick={() => onEdit(row)}
                    style={{ minWidth: 44, height: 44 }}
                  />
                )}
                {canDelete && (
                  <Popconfirm
                    title="Hapus agenda ini?"
                    description="Agenda akan ditandai terhapus (soft delete)."
                    okText="Ya, Hapus"
                    okButtonProps={{ danger: true, loading: deleting }}
                    cancelText="Batal"
                    onConfirm={() => onDelete(row)}
                  >
                    <Button
                      type="text"
                      danger
                      icon={<DeleteOutlined />}
                      aria-label={`Hapus agenda ${row.title}`}
                      style={{ minWidth: 44, height: 44 }}
                    />
                  </Popconfirm>
                )}
              </>
            }
          />
        )
      }}
    />
  )
}
