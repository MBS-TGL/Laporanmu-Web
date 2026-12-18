import { useMemo, useState } from 'react'
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Grid,
  Row,
  Select,
  Skeleton,
  Space,
  Typography,
  theme,
} from 'antd'
import { BarChartOutlined, BulbOutlined, ReloadOutlined, RiseOutlined, WarningOutlined } from '@ant-design/icons'
import { StatChip } from '../../../shared/components/StatChip'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { useClassesBrief } from '../../students/hooks'
import { useRiskTrend, useStudentWarnings } from '../hooks'
import { RiskTrendChart } from '../components/RiskTrendChart'
import { countBySeverity } from '../severity'
import {
  countReasonCategories,
  REASON_CATEGORIES,
  REASON_META,
  topGroups,
  type GroupSummary,
} from '../riskAnalytics'

const DAY_OPTIONS = [
  { value: 14, label: '14 hari terakhir' },
  { value: 30, label: '30 hari terakhir' },
  { value: 60, label: '60 hari terakhir' },
  { value: 90, label: '90 hari terakhir' },
]

function GroupList({ title, groups }: { title: string; groups: GroupSummary[] }) {
  const { token } = theme.useToken()
  return (
    <Card title={title} size="small">
      {groups.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada data" />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {groups.map((group) => (
            <div
              key={group.label}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                paddingBottom: 8,
                borderBottom: `1px solid ${token.colorBorderSecondary}`,
              }}
            >
              <Typography.Text strong ellipsis style={{ minWidth: 0 }}>
                {group.label}
              </Typography.Text>
              <Typography.Text type="secondary" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                {group.students} santri · rata-rata skor {group.avgScore}
              </Typography.Text>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

export function RiskAnalyticsTab({ active }: { active: boolean }) {
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const [days, setDays] = useState(30)
  const [classIds, setClassIds] = useState<string[]>([])
  const classesQuery = useClassesBrief()
  const warningsQuery = useStudentWarnings({ days, classIds })
  const trendQuery = useRiskTrend({ days, classIds })

  const rows = useMemo(() => warningsQuery.data ?? [], [warningsQuery.data])
  const trend = useMemo(() => trendQuery.data ?? [], [trendQuery.data])
  const totalSignals = useMemo(() => trend.reduce((sum, point) => sum + point.total, 0), [trend])
  const peak = useMemo(
    () => trend.reduce((best, point) => (point.total > best.total ? point : best), { total: 0, day: '' }),
    [trend],
  )
  const counts = useMemo(() => countBySeverity(rows), [rows])
  const reasons = useMemo(() => countReasonCategories(rows), [rows])
  const classes = useMemo(() => topGroups(rows, 'class_name', 5), [rows])
  const dorms = useMemo(() => topGroups(rows, 'dorm_name', 5), [rows])
  const loading = warningsQuery.isPending || trendQuery.isPending
  const error = warningsQuery.error ?? trendQuery.error

  const actions = useTabActions(
    active,
    <Button
      icon={<ReloadOutlined />}
      loading={warningsQuery.isFetching || trendQuery.isFetching}
      onClick={() => {
        void warningsQuery.refetch()
        void trendQuery.refetch()
      }}
    >
      Muat ulang
    </Button>,
  )

  return (
    <div>
      {actions}
      <Space wrap size={[10, 10]} style={{ marginBottom: 14 }}>
        <Select
          value={days}
          onChange={setDays}
          options={DAY_OPTIONS}
          style={{ minWidth: 170 }}
          aria-label="Rentang hari analitik"
        />
        <Select
          mode="multiple"
          allowClear
          value={classIds}
          onChange={setClassIds}
          placeholder="Semua kelas"
          options={(classesQuery.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
          style={{ minWidth: 220 }}
          maxTagCount="responsive"
          aria-label="Filter kelas analitik"
        />
      </Space>

      <Space wrap size={[8, 8]} style={{ marginBottom: 12 }}>
        <StatChip
          icon={<WarningOutlined />}
          label="Santri terpantau"
          value={rows.length}
          color="rose"
          loading={loading}
        />
        <StatChip
          icon={<BulbOutlined />}
          label="Kritis"
          value={counts.high}
          color="amber"
          loading={loading}
        />
        <StatChip
          icon={<RiseOutlined />}
          label={`Sinyal ${days} hari`}
          value={totalSignals}
          color="purple"
          loading={loading}
        />
        <StatChip
          icon={<BarChartOutlined />}
          label="Puncak harian"
          value={peak.total}
          color="sky"
          loading={loading}
        />
      </Space>

      {error && (
        <Alert
          type="error"
          showIcon
          message="Gagal memuat analitik risiko"
          description={error instanceof Error ? error.message : 'Pastikan migrasi 0173 sudah dijalankan.'}
          action={
            <Button
              size="small"
              onClick={() => {
                void warningsQuery.refetch()
                void trendQuery.refetch()
              }}
            >
              Coba lagi
            </Button>
          }
          style={{ marginBottom: 12 }}
        />
      )}

      {loading ? (
        <Card>
          <Skeleton active paragraph={{ rows: 5 }} />
        </Card>
      ) : (
        <>
          <Card
            title={`Tren sinyal risiko (${days} hari)`}
            size="small"
            style={{ marginBottom: 12 }}
          >
            <RiskTrendChart points={trend} loading={trendQuery.isFetching} />
            {peak.day && (
              <Typography.Paragraph type="secondary" style={{ fontSize: 12, margin: '10px 0 0' }}>
                Puncak pada {peak.day} dengan {peak.total} sinyal. Sinyal berasal dari poin pelanggaran,
                alpa absensi harian, dan kunjungan kesehatan santri aktif.
              </Typography.Paragraph>
            )}
          </Card>

          <Row gutter={[12, 12]} style={{ marginBottom: 12 }}>
            <Col xs={24} lg={12}>
              <Card title="Alasan terpicu" size="small">
                <Space wrap size={[8, 8]}>
                  {REASON_CATEGORIES.map((key) => {
                    const meta = REASON_META[key]
                    return (
                      <StatChip
                        key={key}
                        icon={<BulbOutlined />}
                        label={meta.label}
                        value={reasons[key]}
                        color={meta.color}
                      />
                    )
                  })}
                </Space>
                {rows.length === 0 && (
                  <Typography.Paragraph type="secondary" style={{ fontSize: 12, margin: '10px 0 0' }}>
                    Tidak ada santri yang melewati ambang pada rentang dan kelas terpilih.
                  </Typography.Paragraph>
                )}
              </Card>
            </Col>
            <Col xs={24} lg={12}>
              <Card title="Ringkasan" size="small">
                <Typography.Paragraph style={{ margin: 0 }}>
                  {rows.length} santri perlu perhatian, {counts.high} berstatus kritis, dan {counts.medium} perlu
                  pemantauan. Total {totalSignals} sinyal tercatat dalam {days} hari terakhir.
                </Typography.Paragraph>
              </Card>
            </Col>
          </Row>

          <Row gutter={[12, 12]}>
            <Col xs={24} lg={12}>
              <GroupList title="Kelas dengan santri berisiko" groups={classes} />
            </Col>
            <Col xs={24} lg={12}>
              <GroupList title="Asrama dengan santri berisiko" groups={dorms} />
            </Col>
          </Row>
          {isMobile && (
            <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: 12 }}>
              Grafik dan tabel dapat digeser horizontal di layar sempit.
            </Typography.Paragraph>
          )}
        </>
      )}
    </div>
  )
}
