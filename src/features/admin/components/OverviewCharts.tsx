import { Button, Col, Row, Segmented, Typography, theme } from 'antd'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Panel } from '../ui'

const TOOLTIP_CONTENT_STYLE = { borderRadius: 10, fontSize: 12.5 } as const

const RANGE_OPTIONS = [
  { label: '7 hari', value: 7 },
  { label: '14 hari', value: 14 },
  { label: '30 hari', value: 30 },
]

interface OverviewChartsProps {
  activityData: Array<{ date: string; label: string; total: number }>
  pieData: Array<{ name: string; value: number }>
  range: number
  onRangeChange: (range: number) => void
  todayActivity: number
  excludeLogs: boolean
  onToggleExcludeLogs: () => void
  onOpenDatabase: () => void
}

/** Dua kartu analitik Ringkasan: tren aktivitas audit dan distribusi baris tabel. */
export function OverviewCharts({
  activityData,
  pieData,
  range,
  onRangeChange,
  todayActivity,
  excludeLogs,
  onToggleExcludeLogs,
  onOpenDatabase,
}: OverviewChartsProps) {
  const { token } = theme.useToken()
  const totalActivity = activityData.reduce((sum, d) => sum + d.total, 0)

  return (
    <Row gutter={[16, 16]} align="stretch" style={{ marginBottom: 16 }}>
      <Col xs={24} lg={14}>
        <Panel
          title="Aktivitas Audit"
          description={`Total ${totalActivity} aktivitas dalam ${range} hari · hari ini ${todayActivity}`}
          style={{ height: '100%' }}
          extra={<Segmented size="small" options={RANGE_OPTIONS} value={range} onChange={(v) => onRangeChange(v as number)} />}
        >
        <div style={{ width: '100%', height: 240 }}>
          <ResponsiveContainer>
            <AreaChart data={activityData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="auditGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={token.colorPrimary} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={token.colorPrimary} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={token.colorBorderSecondary} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke={token.colorTextTertiary} />
              {/* domain mulai 0 eksplisit: tanpa ini recharts memilih domain
                  sendiri dan kurva bisa terlihat turun di bawah garis nol. */}
              <YAxis allowDecimals={false} domain={[0, 'auto']} tick={{ fontSize: 11 }} stroke={token.colorTextTertiary} />
              <RTooltip formatter={(value) => [`${value} aktivitas`, 'Audit']} contentStyle={TOOLTIP_CONTENT_STYLE} />
              <Area
                type="monotone"
                dataKey="total"
                baseValue={0}
                stroke={token.colorPrimary}
                strokeWidth={2}
                fill="url(#auditGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        </Panel>
      </Col>

      <Col xs={24} lg={10}>
        <Panel
          title="Distribusi Baris per Tabel"
          description={`${pieData.reduce((sum, d) => sum + d.value, 0).toLocaleString('id-ID')} baris ${excludeLogs ? '(tanpa Audit Log)' : '(termasuk Audit Log)'}`}
          style={{ height: '100%' }}
          extra={
            <Button
              size="small"
              type={excludeLogs ? 'primary' : 'default'}
              ghost={excludeLogs}
              onClick={onToggleExcludeLogs}
              style={{ fontSize: 11, height: 24, paddingInline: 8 }}
            >
              {excludeLogs ? 'Tanpa Log' : 'Semua'}
            </Button>
          }
        >
          {/* Bar horizontal terurut, bukan donut 8 warna: peringkat langsung
              terbaca dari panjang bar tanpa harus mencocokkan legenda (R-01/R-29). */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {pieData.map((entry) => {
              const max = pieData[0]?.value || 1
              const pct = Math.max(4, Math.round((entry.value / max) * 100))
              return (
                <button
                  key={entry.name}
                  type="button"
                  title="Lihat kesehatan database"
                  onClick={onOpenDatabase}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    padding: 0,
                    border: 'none',
                    background: 'none',
                    font: 'inherit',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                    <Typography.Text style={{ fontSize: 12.5 }} ellipsis>
                      {entry.name}
                    </Typography.Text>
                    <Typography.Text
                      strong
                      style={{ fontSize: 12, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}
                    >
                      {entry.value.toLocaleString('id-ID')}
                    </Typography.Text>
                  </div>
                  <div
                    style={{
                      width: '100%',
                      height: 6,
                      borderRadius: 999,
                      background: token.colorFillSecondary,
                      overflow: 'hidden',
                    }}
                  >
                    <div style={{ width: `${pct}%`, height: '100%', borderRadius: 999, background: token.colorPrimary }} />
                  </div>
                </button>
              )
            })}
          </div>
        </Panel>
      </Col>
    </Row>
  )
}
