import { Button, Dropdown, Tag, theme } from 'antd'
import { DeleteOutlined, EditOutlined, MoreOutlined } from '@ant-design/icons'
import { CardList, CardRow } from '../../../../shared/components/CardList'
import type { AttendanceMachine, MachineAttendanceLog, MatchStatus } from '../types'

const MATCH_LABEL: Record<MatchStatus, { label: string; color?: string }> = {
  matched: { label: 'Cocok Otomatis', color: 'success' },
  manual: { label: 'Cocok Manual', color: 'processing' },
  unmatched: { label: 'Tidak Dikenal', color: 'warning' },
}

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })

interface MachineLogListMobileProps {
  rows: MachineAttendanceLog[]
  loading: boolean
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  dateStr: string
}

/** Log scan mesin versi ponsel — tabel lima kolom di 390px hanya menyisakan waktu. */
export function MachineLogListMobile({
  rows,
  loading,
  page,
  pageSize,
  onPageChange,
  dateStr,
}: MachineLogListMobileProps) {
  const { token } = theme.useToken()

  return (
    <CardList
      items={rows}
      getKey={(r) => r.id}
      loading={loading}
      flush
      emptyText={`Belum ada log scan pada tanggal ${dateStr}`}
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(row) => {
        const meta = MATCH_LABEL[row.matched_status]
        return (
          <CardRow
            title={row.students?.name ?? 'Belum terdaftar'}
            subtitle={
              row.students
                ? [row.students.registration_code, row.students.classes?.name].filter(Boolean).join(' · ')
                : `UID mesin ${row.device_user_id}`
            }
            meta={
              <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                {fmtTime(row.scan_time)}
                <div style={{ fontSize: 10.5, fontWeight: 400, color: token.colorTextTertiary }}>
                  {fmtDate(row.scan_time)}
                </div>
              </span>
            }
            badge={
              <Tag color={meta.color} style={{ marginInlineEnd: 0 }}>
                {meta.label}
              </Tag>
            }
            fields={
              row.attendance_machines
                ? [{ label: 'Mesin', value: row.attendance_machines.name }]
                : undefined
            }
          />
        )
      }}
    />
  )
}

interface MachineListMobileProps {
  rows: AttendanceMachine[]
  loading: boolean
  canWrite: boolean
  canDelete: boolean
  onEdit: (machine: AttendanceMachine) => void
  onDelete: (machine: AttendanceMachine) => void
}

/** Master mesin versi ponsel — aksi sama dengan tabel, dikumpulkan di menu ⋯. */
export function MachineListMobile({
  rows,
  loading,
  canWrite,
  canDelete,
  onEdit,
  onDelete,
}: MachineListMobileProps) {
  const { token } = theme.useToken()

  return (
    <CardList
      items={rows}
      getKey={(r) => r.id}
      loading={loading}
      flush
      emptyText="Belum ada mesin presensi — daftarkan mesin pertama"
      renderRow={(row) => (
        <CardRow
          title={row.name}
          subtitle={row.location ?? undefined}
          meta={
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>
              {row.last_seen_at ? fmtTime(row.last_seen_at) : 'Belum terhubung'}
            </span>
          }
          badge={
            <Tag color={row.is_active ? 'success' : undefined} style={{ marginInlineEnd: 0 }}>
              {row.is_active ? 'Aktif' : 'Nonaktif'}
            </Tag>
          }
          fields={[
            { label: 'Serial', value: row.serial_no },
            {
              label: 'Terakhir',
              value: row.last_seen_at ? fmtDate(row.last_seen_at) : '—',
            },
          ]}
          actions={
            (canWrite || canDelete) && (
              <>
                {canWrite && (
                  <Button size="small" icon={<EditOutlined />} onClick={() => onEdit(row)}>
                    Edit
                  </Button>
                )}
                <Dropdown
                  trigger={['click']}
                  menu={{
                    items: canDelete
                      ? [
                          {
                            key: 'delete',
                            icon: <DeleteOutlined />,
                            label: 'Hapus mesin',
                            danger: true,
                            onClick: () => onDelete(row),
                          },
                        ]
                      : [],
                  }}
                >
                  <Button
                    type="text"
                    icon={<MoreOutlined />}
                    aria-label={`Aksi untuk mesin ${row.name}`}
                    style={{ minWidth: 44, height: 44, color: token.colorTextSecondary }}
                  />
                </Dropdown>
              </>
            )
          }
        />
      )}
    />
  )
}
