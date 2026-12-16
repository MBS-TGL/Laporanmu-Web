import { Button, Popconfirm, Space, Tag, Tooltip, type TableColumnsType } from 'antd'
import {
  ClockCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  EnvironmentOutlined,
} from '@ant-design/icons'
import { formatYearDate } from '../../yearMeta'
import { CATEGORY_META, impactLabel, timeRangeLabel } from '../calendarMeta'
import type { CalendarEvent } from '../types'

interface BuildCalendarColumnsArgs {
  canWrite: boolean
  canDelete: boolean
  deleting: boolean
  actions: {
    onEdit: (event: CalendarEvent) => void
    onDelete: (event: CalendarEvent) => void
  }
  colors: { tertiary: string; quaternary: string }
}

const noWrapHeader = () => ({ style: { whiteSpace: 'nowrap' as const } })

export function buildCalendarColumns({
  canWrite,
  canDelete,
  deleting,
  actions,
  colors,
}: BuildCalendarColumnsArgs): TableColumnsType<CalendarEvent> {
  return [
    {
      title: 'Tanggal',
      key: 'date',
      width: 185,
      onHeaderCell: noWrapHeader,
      render: (_, row) => {
        const isSame = row.start_date === row.end_date
        const range = isSame
          ? formatYearDate(row.start_date)
          : `${formatYearDate(row.start_date)} - ${formatYearDate(row.end_date)}`
        const time = timeRangeLabel(row.start_time, row.end_time)
        return (
          <div style={{ whiteSpace: 'nowrap' }}>
            <div title={range} style={{ fontWeight: 600 }}>
              {range}
            </div>
            {time && (
              <div style={{ fontSize: 12, color: colors.tertiary, marginTop: 2 }}>
                <ClockCircleOutlined style={{ marginRight: 4 }} />
                {time}
              </div>
            )}
          </div>
        )
      },
    },
    {
      title: 'Agenda / Keterangan',
      key: 'title',
      onHeaderCell: noWrapHeader,
      render: (_, row) => {
        const meta = [
          row.target_level !== 'ALL' ? `Jenjang ${row.target_level}` : null,
          row.description,
          row.location,
        ]
          .filter(Boolean)
          .join(' · ')
        return (
          <div style={{ minWidth: 0 }}>
            <div
              title={row.title}
              style={{
                fontWeight: 600,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {row.title}
            </div>
            {meta && (
              <div
                title={meta}
                style={{
                  fontSize: 12,
                  color: colors.tertiary,
                  marginTop: 2,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {row.location && <EnvironmentOutlined style={{ marginRight: 4 }} />}
                {meta}
              </div>
            )}
          </div>
        )
      },
    },
    {
      title: 'Kategori',
      key: 'category',
      width: 110,
      onHeaderCell: noWrapHeader,
      render: (_, row) => {
        const meta = CATEGORY_META[row.category]
        return (
          <Tag color={meta.tagColor} style={{ borderRadius: 6 }}>
            {meta.label}
          </Tag>
        )
      },
    },
    {
      title: 'Dampak ke Absensi & KBM',
      key: 'impact',
      width: 200,
      responsive: ['lg'],
      onHeaderCell: noWrapHeader,
      render: (_, row) => (
        <span
          title={impactLabel(row.impact, row.category)}
          style={{
            display: 'block',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            color: colors.tertiary,
            fontSize: 13,
          }}
        >
          {impactLabel(row.impact, row.category)}
        </span>
      ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 96,
      onHeaderCell: noWrapHeader,
      render: (_, row) =>
        canWrite || canDelete ? (
          <Space size={0}>
            {canWrite && (
              <Tooltip title="Edit agenda">
                <Button
                  type="text"
                  icon={<EditOutlined />}
                  aria-label={`Edit agenda ${row.title}`}
                  onClick={() => actions.onEdit(row)}
                />
              </Tooltip>
            )}
            {canDelete && (
              <Popconfirm
                title="Hapus agenda ini?"
                description="Agenda akan ditandai terhapus (soft delete)."
                okText="Ya, Hapus"
                okButtonProps={{ danger: true, loading: deleting }}
                cancelText="Batal"
                onConfirm={() => actions.onDelete(row)}
              >
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label={`Hapus agenda ${row.title}`}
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
