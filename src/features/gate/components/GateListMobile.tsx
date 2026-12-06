import { Button, Checkbox, theme } from 'antd'
import { EnterOutlined, ExportOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { StatusTag } from '../../../shared/components/StatusTag'
import { formatDisplayName } from '../../../shared/utils/displayName'
import type { GateLog } from '../types'

interface GateListMobileProps {
  logs: GateLog[]
  selectedIds: string[]
  setSelectedIds: (ids: string[]) => void
  /** Menerima log penuh: drawer riwayat butuh nama, kode, dan kelas santri. */
  onStudentHistory: (log: GateLog) => void
  onStudentDetail: (studentId: string) => void
}

/**
 * Log gerbang versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya lima kolom (waktu, santri, kelas, arah, catatan, pencatat). Di 390px
 * yang terbaca hanya waktu dan nama. Kartu menyusun hal yang sama dengan
 * arah sebagai penanda teratas, karena itu informasi yang dicari saat memantau
 * gerbang.
 */
export function GateListMobile({
  logs,
  selectedIds,
  setSelectedIds,
  onStudentHistory,
  onStudentDetail,
}: GateListMobileProps) {
  const { token } = theme.useToken()
  const selected = new Set(selectedIds)

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {logs.map((row) => {
        const exit = row.direction === 'exit'
        return (
          <div
            key={row.id}
            style={{
              display: 'flex',
              gap: 10,
              padding: 12,
              borderRadius: 10,
              border: `1px solid ${token.colorBorderSecondary}`,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ display: 'grid', placeItems: 'start', minWidth: 24, paddingTop: 2 }}>
              <Checkbox
                checked={selected.has(row.id)}
                onChange={(e) =>
                  setSelectedIds(
                    e.target.checked
                      ? [...selectedIds, row.id]
                      : selectedIds.filter((id) => id !== row.id),
                  )
                }
                aria-label={`Pilih log ${row.student?.name ?? ''}`}
              />
            </div>

            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <Button
                    type="link"
                    onClick={() => onStudentHistory(row)}
                    style={{ padding: 0, height: 'auto', fontWeight: 600, fontSize: 13.5 }}
                  >
                    {row.student?.name ? formatDisplayName(row.student.name) : '-'}
                  </Button>
                  <Button
                    type="link"
                    onClick={() => row.student && onStudentDetail(row.student.id)}
                    style={{ padding: 0, height: 'auto', fontSize: 11.5, display: 'block' }}
                  >
                    {row.student?.registration_code}
                    {row.student?.classes?.name ? ` · ${row.student.classes.name}` : ''}
                  </Button>
                </div>
                <StatusTag
                  color={exit ? 'orange' : 'green'}
                  icon={exit ? <ExportOutlined /> : <EnterOutlined />}
                >
                  {exit ? 'Keluar' : 'Masuk'}
                </StatusTag>
              </div>

              <div
                style={{
                  marginTop: 4,
                  fontSize: 11.5,
                  color: token.colorTextSecondary,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {dayjs(row.occurred_at).format('DD MMM YYYY HH:mm')}
                {row.recorder?.name ? ` · ${row.recorder.name}` : ''}
              </div>
              {row.note && (
                <div style={{ fontSize: 12, color: token.colorText, marginTop: 2 }}>
                  {row.note}
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
