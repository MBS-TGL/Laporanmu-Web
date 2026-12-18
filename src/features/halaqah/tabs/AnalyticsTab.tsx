import { useMemo } from 'react'
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Progress,
  Row,
  Skeleton,
  Space,
  Tag,
  Typography,
  theme,
} from 'antd'
import {
  CheckCircleOutlined,
  FilterOutlined,
  ReloadOutlined,
  StarOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { StatChip } from '../../../shared/components/StatChip'
import { YearSelect } from '../../../shared/components/YearSelect'
import { useActiveYear } from '../../../shared/hooks/useActiveYear'
import { useAssessmentRoster, useTahfidzInsights } from '../hooks'
import { useScopedHalaqah } from '../useHalaqahScope'
import { summarizeTahfidz, topReciters } from '../tahfidzInsights'

const QUALITY_ROWS = [
  { key: 'excellent', label: 'Sangat Baik' },
  { key: 'good', label: 'Baik' },
  { key: 'needs_work', label: 'Perlu Perbaikan' },
  { key: 'unrated', label: 'Belum dinilai' },
] as const

export function AnalyticsTab({ active }: { active: boolean }) {
  const { token } = theme.useToken()
  const { year, years, setYear } = useActiveYear()
  const scope = useScopedHalaqah()
  const scopeGroupIds = scope.scoped ? (scope.groups ?? []).map((group) => group.id) : undefined
  const rosterQuery = useAssessmentRoster(scopeGroupIds, {
    enabled: scope.scoped && !scope.isLoading,
  })
  const insightStudentIds = scope.scoped ? (rosterQuery.data ?? []).map((row) => row.id) : undefined
  const scopePending = scope.isLoading || (scope.scoped && rosterQuery.isPending)
  const insightsQuery = useTahfidzInsights(year?.id, insightStudentIds, {
    enabled: !scopePending,
  })

  const rows = useMemo(() => insightsQuery.data ?? [], [insightsQuery.data])
  const summary = useMemo(() => summarizeTahfidz(rows), [rows])
  const top = useMemo(() => topReciters(rows, 5), [rows])
  const loading = scopePending || insightsQuery.isPending

  const actions = useTabActions(
    active,
    <Button
      icon={<ReloadOutlined />}
      loading={insightsQuery.isFetching}
      onClick={() => void insightsQuery.refetch()}
    >
      Muat ulang
    </Button>,
  )

  const qualityCounts: Record<(typeof QUALITY_ROWS)[number]['key'], number> = {
    excellent: summary.excellent,
    good: summary.good,
    needs_work: summary.needsWork,
    unrated: summary.unrated,
  }
  const qualityColors: Record<(typeof QUALITY_ROWS)[number]['key'], string> = {
    excellent: token.colorSuccess,
    good: token.colorPrimary,
    needs_work: token.colorWarning,
    unrated: token.colorTextQuaternary,
  }

  return (
    <div>
      {actions}
      <Space wrap size={[10, 10]} style={{ marginBottom: 14 }}>
        <YearSelect years={years} value={year?.id} onChange={setYear} />
        {scope.scoped && (
          <Tag icon={<FilterOutlined />} color="blue">
            Hanya kelompok yang Anda ampu
          </Tag>
        )}
      </Space>

      <Space wrap size={[8, 8]} style={{ marginBottom: 12 }}>
        <StatChip
          icon={<StarOutlined />}
          label="Total setoran"
          value={summary.total}
          color="indigo"
          loading={loading}
        />
        <StatChip
          icon={<CheckCircleOutlined />}
          label="Ziyadah"
          value={summary.ziyadah}
          color="emerald"
          loading={loading}
        />
        <StatChip
          icon={<ReloadOutlined />}
          label="Murojaah"
          value={summary.murojaah}
          color="sky"
          loading={loading}
        />
        <StatChip
          icon={<TeamOutlined />}
          label="Santri aktif"
          value={summary.activeStudents}
          color="purple"
          loading={loading}
        />
        <StatChip
          icon={<CheckCircleOutlined />}
          label="Belum diparaf"
          value={summary.unverified}
          color="amber"
          loading={loading}
        />
      </Space>

      {insightsQuery.isError ? (
        <Alert
          type="error"
          showIcon
          message="Gagal memuat analitik tahfizh"
          description={
            insightsQuery.error instanceof Error
              ? insightsQuery.error.message
              : 'Pastikan migrasi 0174 sudah dijalankan.'
          }
          action={
            <Button size="small" onClick={() => void insightsQuery.refetch()}>
              Coba lagi
            </Button>
          }
        />
      ) : loading ? (
        <Card>
          <Skeleton active paragraph={{ rows: 6 }} />
        </Card>
      ) : !year ? (
        <Card>
          <Empty description="Pilih tahun ajaran untuk melihat analitik tahfizh" />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <Empty description="Belum ada setoran atau target tahfizh pada tahun ajaran ini" />
        </Card>
      ) : (
        <>
          <Row gutter={[12, 12]} style={{ marginBottom: 12 }}>
            <Col xs={24} lg={12}>
              <Card title="Kualitas setoran" size="small">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {QUALITY_ROWS.map((item) => {
                    const count = qualityCounts[item.key]
                    const pct = summary.total > 0 ? Math.round((count / summary.total) * 100) : 0
                    return (
                      <div key={item.key}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                          <span>{item.label}</span>
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            {count} ({pct}%)
                          </Typography.Text>
                        </div>
                        <Progress
                          percent={pct}
                          size="small"
                          showInfo={false}
                          strokeColor={qualityColors[item.key]}
                          aria-label={`${item.label}: ${count} setoran`}
                        />
                      </div>
                    )
                  })}
                </div>
              </Card>
            </Col>
            <Col xs={24} lg={12}>
              <Card title="Capaian target juz" size="small">
                {summary.targetCount === 0 ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="Belum ada target juz per santri pada tahun ini"
                  />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                        <span>Rata-rata progres target</span>
                        <Typography.Text strong style={{ fontSize: 12 }}>
                          {summary.avgTargetProgress}%
                        </Typography.Text>
                      </div>
                      <Progress
                        percent={summary.avgTargetProgress}
                        size="small"
                        showInfo={false}
                        strokeColor={token.colorPrimary}
                        aria-label={`Rata-rata progres target ${summary.avgTargetProgress} persen`}
                      />
                    </div>
                    <Typography.Paragraph style={{ margin: 0 }}>
                      {summary.targetAchieved} dari {summary.targetCount} santri sudah mencapai target juz.
                    </Typography.Paragraph>
                  </div>
                )}
              </Card>
            </Col>
          </Row>

          <Card title="Santri paling rajin" size="small">
            {top.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada setoran" />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {top.map((row, index) => (
                  <div
                    key={row.student_id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      flexWrap: 'wrap',
                      paddingBottom: 10,
                      borderBottom:
                        index < top.length - 1 ? `1px solid ${token.colorBorderSecondary}` : undefined,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <Typography.Text strong>
                        {index + 1}. {row.student_name}
                      </Typography.Text>
                      <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                        {row.class_name ?? 'Tanpa kelas'}
                        {row.last_recorded_at ? ` · terakhir ${row.last_recorded_at}` : ''}
                      </Typography.Text>
                    </div>
                    <Space wrap size={[6, 6]}>
                      <Tag color="green">{row.ziyadah} ziyadah</Tag>
                      <Tag color="blue">{row.murojaah} murojaah</Tag>
                      {row.has_target && (
                        <Tag color={row.completed_juz >= row.target_juz ? 'gold' : 'default'}>
                          {row.completed_juz}/{row.target_juz} juz
                        </Tag>
                      )}
                      {row.verified < row.total && (
                        <Tag color="orange">{row.total - row.verified} belum diparaf</Tag>
                      )}
                    </Space>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
