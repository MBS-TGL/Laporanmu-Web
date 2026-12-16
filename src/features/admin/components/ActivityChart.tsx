import { Segmented, theme } from 'antd'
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

interface ActivityChartProps {
  data: Array<{ date: string; label: string; total: number }>
  range: number
  onRangeChange: (range: number) => void
  todayActivity: number
  /** Tinggi isi grafik; panel mengikuti tetangganya lewat `height: '100%'`. */
  height: number
}

/**
 * Tren aktivitas audit. Dipisah ke file sendiri supaya recharts (~309 KB)
 * hanya diunduh saat panel grafik ini benar-benar tampil, bukan bersama
 * seluruh chunk tab Ringkasan.
 */
export function ActivityChart({ data, range, onRangeChange, todayActivity, height }: ActivityChartProps) {
  const { token } = theme.useToken()
  const total = data.reduce((sum, d) => sum + d.total, 0)

  return (
    <Panel
      title="Aktivitas Audit"
      description={`${total} aktivitas dalam ${range} hari, hari ini ${todayActivity}`}
      style={{ height: '100%' }}
      extra={
        <Segmented size="small" options={RANGE_OPTIONS} value={range} onChange={(v) => onRangeChange(v as number)} />
      }
    >
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ top: 4, right: 8, left: -22, bottom: -4 }}>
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
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  )
}
