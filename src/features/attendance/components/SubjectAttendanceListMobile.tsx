import { Empty, Tag, theme } from 'antd'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { STATUS_META } from '../constants'

type SubjectStatus = 'H' | 'S' | 'I' | 'A'

const shortTime = (t: string) => t.slice(0, 5)

interface SlotBrief {
  schedule_id: string
  start_time: string
  end_time: string
  subject?: string | null
}

interface SubjectStudentRow {
  id: string
  name: string
}

interface SubjectAttendanceListMobileProps {
  slots: SlotBrief[]
  students: SubjectStudentRow[]
  /** status per `${studentId}:${scheduleId}` */
  drafts: Map<string, SubjectStatus>
  canWrite: boolean
  loading?: boolean
  onCycle: (studentId: string, scheduleId: string, current: SubjectStatus | undefined) => void
}

/**
 * Absensi Mapel versi ponsel (docs/UI-PATTERN.md §8).
 * Grid desktop adalah matriks santri × jam pelajaran dengan lebar
 * `180 + jam × 72` px; di 390px hanya kolom nama yang terlihat. Kartu
 * menyusunnya per SANTRI: satu baris chip per jam pelajaran, tiap chip 44px
 * dan tetap bersiklus H → S → I → A seperti sel desktop.
 */
export function SubjectAttendanceListMobile({
  slots,
  students,
  drafts,
  canWrite,
  loading,
  onCycle,
}: SubjectAttendanceListMobileProps) {
  const { token } = theme.useToken()

  return (
    <CardList
      items={students}
      getKey={(s) => s.id}
      loading={loading}
      flush
      emptyText="Belum ada santri di kelas ini"
      renderRow={(student) => (
        <CardRow
          title={student.name}
          badge={
            slots.length > 0 ? (
              <Tag style={{ marginInlineEnd: 0 }}>
                {slots.length} jam pelajaran
              </Tag>
            ) : undefined
          }
          actions={
            slots.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada jadwal hari ini" />
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, width: '100%' }}>
                {slots.map((slot, idx) => {
                  const status = drafts.get(`${student.id}:${slot.schedule_id}`)
                  const meta = status ? STATUS_META[status] : null
                  return (
                    <button
                      key={slot.schedule_id}
                      type="button"
                      disabled={!canWrite}
                      onClick={() => onCycle(student.id, slot.schedule_id, status)}
                      aria-label={`${student.name} jam ${idx + 1} (${shortTime(slot.start_time)}): ${
                        meta?.label ?? 'kosong'
                      }`}
                      style={{
                        minWidth: 52,
                        height: 44,
                        borderRadius: 9,
                        display: 'grid',
                        placeItems: 'center',
                        lineHeight: 1.1,
                        border: `1px solid ${meta ? meta.color : token.colorBorderSecondary}`,
                        background: meta ? `${meta.color}1a` : 'transparent',
                        color: meta ? meta.color : token.colorTextTertiary,
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: canWrite ? 'pointer' : 'not-allowed',
                      }}
                    >
                      <span style={{ fontSize: 9.5, fontWeight: 600, opacity: 0.75 }}>
                        J{idx + 1}
                      </span>
                      <span>{status ?? '—'}</span>
                    </button>
                  )
                })}
              </div>
            )
          }
        />
      )}
    />
  )
}
