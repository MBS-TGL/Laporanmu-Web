import { Input, Progress, Space, Tag, Tooltip, theme } from 'antd'
import { CardList, CardRow } from '../../../../shared/components/CardList'
import {
  TEACHER_ATTENDANCE_STATUS_META,
  type TeacherAttendanceStatus,
} from '../types'
import { TEACHER_STATUS_OPTIONS } from '../grid'

export interface DailyCardRow {
  id: string
  name: string
  nbm: string | null
  subject: string | null
  currentStatus: TeacherAttendanceStatus | undefined
  currentNote: string | undefined
}

export interface RecapCardRow {
  teacher: { id: string; name: string; nbm: string | null; subject: string | null }
  entry:
    | {
        hadir: number
        sakit: number
        izin: number
        tugasLuar: number
        recorded: number
        pct: number
      }
    | undefined
}

interface DailyListProps {
  rows: DailyCardRow[]
  loading: boolean
  canWrite: boolean
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  hasFilters: boolean
  onStatusChange: (teacherId: string, status: TeacherAttendanceStatus) => void
  onNoteChange: (teacherId: string, note: string) => void
}

/**
 * Absensi guru mode Harian versi ponsel (docs/UI-PATTERN.md §8). Di tabel,
 * status diubah lewat tombol kecil 36x30 dan catatan lewat Input sebaris; di
 * 390px keduanya mengecil. Kartu memberi target sentuh 44px.
 */
export function DailyListMobile({
  rows,
  loading,
  canWrite,
  page,
  pageSize,
  onPageChange,
  hasFilters,
  onStatusChange,
  onNoteChange,
}: DailyListProps) {
  const { token } = theme.useToken()

  return (
    <CardList
      items={rows}
      getKey={(r) => r.id}
      loading={loading}
      flush
      emptyText={
        hasFilters ? 'Tidak ada guru/karyawan yang cocok' : 'Belum ada guru/karyawan aktif'
      }
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(row) => (
        <CardRow
          title={row.name}
          subtitle={[row.nbm ? `NBM ${row.nbm}` : null, row.subject].filter(Boolean).join(' · ') || undefined}
          badge={
            row.currentStatus ? (
              <Tag
                color={TEACHER_ATTENDANCE_STATUS_META[row.currentStatus].color}
                style={{ marginInlineEnd: 0 }}
              >
                {TEACHER_ATTENDANCE_STATUS_META[row.currentStatus].label}
              </Tag>
            ) : (
              <Tag style={{ marginInlineEnd: 0 }}>Belum diisi</Tag>
            )
          }
          actions={
            <>
              <Space size={4} style={{ marginRight: 'auto' }}>
                {TEACHER_STATUS_OPTIONS.map((opt) => {
                  const active = row.currentStatus === opt.value
                  return (
                    <Tooltip key={opt.value} title={opt.label}>
                      <button
                        onClick={() => onStatusChange(row.id, opt.value)}
                        disabled={!canWrite}
                        aria-label={`${opt.label} untuk ${row.name}`}
                        aria-pressed={active}
                        style={{
                          minWidth: 44,
                          height: 44,
                          borderRadius: 9,
                          border: `1px solid ${active ? opt.color : token.colorBorder}`,
                          background: active ? opt.color : 'transparent',
                          color: active ? '#fff' : opt.color,
                          fontWeight: 800,
                          fontSize: 13,
                          cursor: canWrite ? 'pointer' : 'default',
                          opacity: canWrite || active ? 1 : 0.55,
                        }}
                      >
                        {opt.short}
                      </button>
                    </Tooltip>
                  )
                })}
              </Space>
              <Input
                placeholder="Catatan (opsional)"
                value={row.currentNote ?? ''}
                disabled={!canWrite}
                onChange={(e) => onNoteChange(row.id, e.target.value)}
                aria-label={`Catatan untuk ${row.name}`}
                style={{ flex: '1 1 100%' }}
              />
            </>
          }
        />
      )}
    />
  )
}

interface RecapListProps {
  rows: RecapCardRow[]
  loading: boolean
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  hasFilters: boolean
}

/** Rekap bulanan guru versi ponsel — angka per status, lalu bar persentase. */
export function RecapListMobile({
  rows,
  loading,
  page,
  pageSize,
  onPageChange,
  hasFilters,
}: RecapListProps) {
  const { token } = theme.useToken()

  return (
    <CardList
      items={rows}
      getKey={(r) => r.teacher.id}
      loading={loading}
      flush
      emptyText={
        hasFilters ? 'Tidak ada guru/karyawan yang cocok' : 'Belum ada catatan absensi bulan ini'
      }
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(row) => {
        const e = row.entry
        const attention = e ? e.sakit + e.izin >= 3 : false
        return (
          <CardRow
            title={row.teacher.name}
            subtitle={
              [row.teacher.nbm ? `NBM ${row.teacher.nbm}` : null, row.teacher.subject]
                .filter(Boolean)
                .join(' · ') || undefined
            }
            meta={
              e ? (
                <span style={{ fontSize: 13, fontWeight: 700, color: attention ? '#dc2626' : undefined }}>
                  {e.pct}%
                </span>
              ) : undefined
            }
            fields={[
              { label: 'Hadir', value: e?.hadir ?? 0 },
              { label: 'Sakit', value: e?.sakit ?? 0 },
              { label: 'Izin', value: e?.izin ?? 0 },
              { label: 'Tugas Luar', value: e?.tugasLuar ?? 0 },
              { label: 'Tercatat', value: e?.recorded ?? 0 },
            ]}
            actions={
              e && e.recorded > 0 ? (
                <Progress
                  percent={e.pct}
                  size="small"
                  showInfo={false}
                  strokeColor={attention ? '#ef4444' : e.pct >= 90 ? '#10b981' : '#6366f1'}
                  style={{ flex: 1, marginBottom: 0 }}
                />
              ) : (
                <span style={{ fontSize: 11.5, color: token.colorTextTertiary, marginRight: 'auto' }}>
                  Belum ada catatan bulan ini
                </span>
              )
            }
          />
        )
      }}
    />
  )
}
