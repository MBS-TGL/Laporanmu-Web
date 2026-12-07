import { Button, Dropdown, InputNumber, Tag, theme } from 'antd'
import { CheckCircleOutlined, CloseCircleOutlined, EditOutlined, DeleteOutlined, MoreOutlined } from '@ant-design/icons'
import type { AssessmentStudent } from '../types'

/**
 * Satu ulangan dalam satu kartu santri: judul, maksimum, dan input nilainya.
 *
 * Di tabel, tiap ulangan adalah satu kolom 130px. Santri dengan enam ulangan
 * menghasilkan tabel 1000px lebih; di 390px yang terbaca hanya nama. Di sini
 * ulangan ditumpuk vertikal, satu baris per ulangan, dengan input di kanan
 * selebar yang nyaman untuk jempol.
 */
interface AssessmentCardsProps {
  students: AssessmentStudent[]
  assessments: { id: string; title: string; max_score: number; assessment_date?: string | null }[]
  canWrite: boolean
  getScore: (assessmentId: string, studentId: string) => number | null
  isDraft: (assessmentId: string, studentId: string) => boolean
  onChange: (assessmentId: string, studentId: string, value: number | null) => void
  averageOf: (studentId: string) => number | null
  averageLabel: string
  loading: boolean
  emptyText: string
  /** Menerima id: pemanggil yang tahu objek Assessment lengkapnya. */
  onEditAssessment: (assessmentId: string) => void
  onDeleteAssessment: (assessmentId: string) => void
}

export function AssessmentCards({
  students,
  assessments,
  canWrite,
  getScore,
  isDraft,
  onChange,
  averageOf,
  averageLabel,
  loading,
  emptyText,
  onEditAssessment,
  onDeleteAssessment,
}: AssessmentCardsProps) {
  const { token } = theme.useToken()

  if (loading) {
    return <div style={{ padding: 16, fontSize: 13, color: token.colorTextSecondary }}>Memuat nilai…</div>
  }
  if (assessments.length === 0) {
    return <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: token.colorTextSecondary }}>{emptyText}</div>
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {students.map((s) => {
        const avg = averageOf(s.id)
        return (
          <div
            key={s.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              padding: 12,
              borderRadius: 10,
              border: `1px solid ${token.colorBorderSecondary}`,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>{s.name}</div>
                <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>{s.registration_code}</div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14, fontVariantNumeric: 'tabular-nums' }}>
                  {avg ?? '—'}
                </div>
                <div style={{ fontSize: 10.5, color: token.colorTextTertiary }}>rata-rata {averageLabel}</div>
              </div>
            </div>

            <div style={{ display: 'grid', gap: 6 }}>
              {assessments.map((a) => {
                const draft = isDraft(a.id, s.id)
                return (
                  <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 12.5 }}>{a.title}</div>
                      <div style={{ fontSize: 11, color: token.colorTextTertiary }}>
                        Maks {a.max_score}
                        {a.assessment_date
                          ? ` · ${new Date(a.assessment_date).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                            })}`
                          : ''}
                      </div>
                    </div>
                    <InputNumber
                      min={0}
                      max={a.max_score}
                      precision={1}
                      disabled={!canWrite}
                      value={getScore(a.id, s.id)}
                      onChange={(v) => onChange(a.id, s.id, v)}
                      style={{
                        width: 84,
                        height: 44,
                        borderColor: draft ? token.colorPrimary : undefined,
                        background: draft ? token.colorPrimaryBg : undefined,
                      }}
                    />
                  </div>
                )
              })}
            </div>

            {canWrite && (
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Dropdown
                  trigger={['click']}
                  placement="bottomRight"
                  menu={{
                    items: assessments.map((a) => ({
                      key: a.id,
                      label: `Kelola "${a.title}"`,
                      children: [
                        { key: `edit:${a.id}`, icon: <EditOutlined />, label: 'Edit ulangan' },
                        {
                          key: `del:${a.id}`,
                          icon: <DeleteOutlined />,
                          label: 'Hapus ulangan',
                          danger: true,
                        },
                      ],
                    })),
                    onClick: ({ key }) => {
                      if (key.startsWith('edit:')) onEditAssessment(key.slice(5))
                      else if (key.startsWith('del:')) onDeleteAssessment(key.slice(4))
                    },
                  }}
                >
                  <Button type="text" icon={<MoreOutlined />} aria-label="Kelola ulangan" style={{ minWidth: 44, height: 44 }} />
                </Dropdown>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** Ringkasan nilai akhir sebagai kartu: satu santri, empat komponen + ketuntasan. */
interface SummaryCardsProps {
  students: AssessmentStudent[]
  formatifLabel: string
  sumatifLabel: string
  ptsLabel: string
  pasLabel: string
  kkm: number
  of: (studentId: string) => {
    formatif: number | null
    sumatif: number | null
    pts: number | null
    pas: number | null
    final: number | null
  }
}

export function SummaryCards({
  students,
  formatifLabel,
  sumatifLabel,
  ptsLabel,
  pasLabel,
  kkm,
  of,
}: SummaryCardsProps) {
  const { token } = theme.useToken()

  if (students.length === 0) {
    return (
      <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: token.colorTextSecondary }}>
        Kelas ini belum punya siswa
      </div>
    )
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {students.map((s) => {
        const v = of(s.id)
        const tuntas = v.final !== null && v.final >= kkm
        return (
          <div
            key={s.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              padding: 12,
              borderRadius: 10,
              border: `1px solid ${token.colorBorderSecondary}`,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>{s.name}</div>
                <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>{s.registration_code}</div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 15, fontVariantNumeric: 'tabular-nums' }}>
                  {v.final ?? '—'}
                </div>
                <div style={{ fontSize: 10.5, color: token.colorTextTertiary }}>nilai akhir</div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '2px 12px',
                fontSize: 11.5,
                fontVariantNumeric: 'tabular-nums',
                color: token.colorTextSecondary,
              }}
            >
              <span>{formatifLabel}: {v.formatif ?? '—'}</span>
              <span>{sumatifLabel}: {v.sumatif ?? '—'}</span>
              <span>{ptsLabel}: {v.pts ?? '—'}</span>
              <span>{pasLabel}: {v.pas ?? '—'}</span>
            </div>

            <div>
              {v.final === null ? (
                <Tag>Belum Ada Nilai</Tag>
              ) : tuntas ? (
                <Tag color="success" icon={<CheckCircleOutlined />}>
                  Tuntas (KKM {kkm})
                </Tag>
              ) : (
                <Tag color="error" icon={<CloseCircleOutlined />}>
                  Belum Tuntas (KKM {kkm})
                </Tag>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
