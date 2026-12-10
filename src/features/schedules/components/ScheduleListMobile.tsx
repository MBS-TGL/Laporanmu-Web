import { Button, Dropdown, Tag, theme } from 'antd'
import { DeleteOutlined, EditOutlined, MoreOutlined, SwapOutlined, WarningOutlined } from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'
import type { Schedule } from '../types'

interface ScheduleListMobileProps {
  rows: Schedule[]
  loading: boolean
  canWrite: boolean
  canDelete: boolean
  hasFilters: boolean
  dayLabels: Record<number, string>
  todayDay: number
  substitutions: Map<string, string>
  conflictIds: Set<string>
  conflictInfo: Map<string, string[]>
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onEdit: (schedule: Schedule) => void
  onDelete: (id: string) => void
  onSubstitute: (schedule: Schedule) => void
}

const shortTime = (t: string) => t.slice(0, 5)

/**
 * Daftar jadwal versi ponsel (docs/UI-PATTERN.md §8). Tabel jadwal punya tujuh
 * kolom; di 390px hari, waktu, dan kelas saling menempel. Kartu menyusunnya
 * vertikal dan menandai bentrok serta guru pengganti.
 */
export function ScheduleListMobile({
  rows,
  loading,
  canWrite,
  canDelete,
  hasFilters,
  dayLabels,
  todayDay,
  substitutions,
  conflictIds,
  conflictInfo,
  page,
  pageSize,
  onPageChange,
  onEdit,
  onDelete,
  onSubstitute,
}: ScheduleListMobileProps) {
  const { token } = theme.useToken()

  return (
    <CardList
      items={rows}
      getKey={(r) => r.id}
      loading={loading}
      flush
      emptyText={hasFilters ? 'Tidak ada jadwal yang cocok dengan filter' : 'Belum ada jadwal KBM'}
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(row) => {
        const conflict = conflictIds.has(row.id)
        const subName = substitutions.get(row.id)
        const moreItems = [
          ...(canWrite
            ? [
                { key: 'edit', icon: <EditOutlined />, label: 'Edit jadwal', onClick: () => onEdit(row) },
                {
                  key: 'sub',
                  icon: <SwapOutlined />,
                  label: 'Tunjuk guru pengganti',
                  onClick: () => onSubstitute(row),
                },
              ]
            : []),
          ...(canDelete
            ? [
                {
                  key: 'delete',
                  icon: <DeleteOutlined />,
                  label: 'Hapus jadwal',
                  danger: true,
                  onClick: () => onDelete(row.id),
                },
              ]
            : []),
        ]

        return (
          <CardRow
            title={row.subjects?.name ?? 'Tanpa mapel'}
            subtitle={`${dayLabels[row.day_of_week] ?? row.day_of_week} · ${shortTime(row.start_time)}–${shortTime(row.end_time)}`}
            meta={row.classes?.name ? <Tag color="blue">{row.classes.name}</Tag> : undefined}
            badge={
              <>
                {conflict ? (
                  <Tag color="error" icon={<WarningOutlined />} style={{ marginInlineEnd: 0 }}>
                    Tabrakan
                  </Tag>
                ) : (
                  <Tag color="success" style={{ marginInlineEnd: 0 }}>
                    Normal
                  </Tag>
                )}
                {row.day_of_week === todayDay && (
                  <Tag color="purple" style={{ marginInlineEnd: 0 }}>
                    Hari ini
                  </Tag>
                )}
              </>
            }
            fields={[
              {
                label: 'Pengajar',
                value: subName ? (
                  <span>
                    <span style={{ textDecoration: 'line-through', opacity: 0.6 }}>
                      {row.employees?.name ?? '-'}
                    </span>{' '}
                    · diganti {subName}
                  </span>
                ) : (
                  row.employees?.name ?? '-'
                ),
              },
              ...(row.room ? [{ label: 'Ruang', value: row.room }] : []),
              ...(conflict && conflictInfo.get(row.id)
                ? [{ label: 'Bentrok', value: conflictInfo.get(row.id)!.join(' • ') }]
                : []),
            ]}
            actions={
              moreItems.length > 0 ? (
                <>
                  {canWrite && (
                    <Button size="small" icon={<EditOutlined />} onClick={() => onEdit(row)}>
                      Edit
                    </Button>
                  )}
                  <Dropdown menu={{ items: moreItems }} trigger={['click']}>
                    <Button
                      type="text"
                      icon={<MoreOutlined />}
                      aria-label={`Aksi untuk jadwal ${row.subjects?.name ?? ''}`}
                      style={{ minWidth: 44, height: 44, color: token.colorTextSecondary }}
                    />
                  </Dropdown>
                </>
              ) : undefined
            }
          />
        )
      }}
    />
  )
}
