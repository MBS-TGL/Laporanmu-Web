import { Card, Spin, Tag, Timeline } from 'antd'
import type { StudentEnrollment } from '../types'
import { TabEmpty } from './DetailBehaviorTab'

const STATUS: Record<StudentEnrollment['status'], { label: string; color: string }> = {
  active: { label: 'Aktif', color: 'green' },
  promoted: { label: 'Naik kelas', color: 'blue' },
  graduated: { label: 'Lulus', color: 'gold' },
  transferred: { label: 'Pindah', color: 'orange' },
  left: { label: 'Keluar', color: 'default' },
}

function fmtDate(value: string | null): string {
  if (!value) return '-'
  return new Date(value).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

interface DetailEnrollmentTabProps {
  enrollments: StudentEnrollment[]
  loading: boolean
}

/** Riwayat kelas per tahun ajaran — sumber arsip, bukan kelas sekarang. */
export function DetailEnrollmentTab({ enrollments, loading }: DetailEnrollmentTabProps) {
  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '48px 0' }}>
        <Spin />
      </div>
    )
  }

  if (enrollments.length === 0) {
    return <TabEmpty title="Riwayat kelas kosong" description="Belum ada data kelas per tahun ajaran untuk santri ini." />
  }

  return (
    <Timeline
      style={{ marginTop: 20 }}
      items={enrollments.map((row) => {
        const status = STATUS[row.status]
        return {
          key: row.id,
          color: row.status === 'active' ? 'green' : 'gray',
          children: (
            <Card size="small" style={{ borderRadius: 13 }} styles={{ body: { padding: '12px 16px' } }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <span style={{ fontWeight: 700, fontSize: 14.5 }}>{row.academic_year?.name ?? '-'}</span>
                <Tag color={status.color} style={{ borderRadius: 6 }}>
                  {status.label}
                </Tag>
              </div>
              <div style={{ marginTop: 6, fontSize: 13, color: '#475569' }}>
                Kelas: <strong>{row.classes?.name ?? '-'}</strong>
              </div>
              <div style={{ marginTop: 2, fontSize: 12.5, color: '#94a3b8' }}>
                {fmtDate(row.started_at)} — {row.ended_at ? fmtDate(row.ended_at) : 'sekarang'}
              </div>
            </Card>
          ),
        }
      })}
    />
  )
}
