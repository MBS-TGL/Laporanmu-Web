import { Button, Segmented, Typography, theme } from 'antd'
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

/** Tren aktivitas audit. Dipisah dari distribusi tabel agar tiap panel bisa
 *  ditata sendiri (satu baris, dua kolom) tanpa membawa pasangannya. */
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

interface TableDistributionProps {
  data: Array<{ name: string; value: number }>
  excludeLogs: boolean
  onToggleExcludeLogs: () => void
  onOpenDatabase: () => void
}

/** Distribusi baris per tabel sebagai bar terurut.
 *
 *  Bar horizontal, bukan donut 8 warna: peringkat langsung terbaca dari
 *  panjang bar tanpa mencocokkan legenda (R-01/R-29). Enam baris saja, karena
 *  dua baris terakhir hanya menambah tinggi tanpa membantu keputusan apa pun;
 *  sisanya tetap terbaca di tab Basis Data lewat klik baris. */
export function TableDistribution({
  data,
  excludeLogs,
  onToggleExcludeLogs,
  onOpenDatabase,
}: TableDistributionProps) {
  const { token } = theme.useToken()
  const shown = data.slice(0, 6)
  const total = data.reduce((sum, d) => sum + d.value, 0)
  const max = shown[0]?.value || 1

  return (
    <Panel
      title="Distribusi Baris per Tabel"
      description={`${total.toLocaleString('id-ID')} baris ${excludeLogs ? '(tanpa Audit Log)' : '(termasuk Audit Log)'}`}
      style={{ height: '100%' }}
      extra={
        <Button
          size="small"
          type={excludeLogs ? 'primary' : 'default'}
          ghost={excludeLogs}
          onClick={onToggleExcludeLogs}
          style={{ fontSize: 11, height: 22, paddingInline: 7 }}
          aria-pressed={excludeLogs}
        >
          {excludeLogs ? 'Tanpa Log' : 'Semua'}
        </Button>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        {shown.map((entry) => {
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
                gap: 3,
                padding: 0,
                border: 'none',
                background: 'none',
                font: 'inherit',
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                <Typography.Text style={{ fontSize: 12 }} ellipsis>
                  {entry.name}
                </Typography.Text>
                <Typography.Text
                  strong
                  style={{ fontSize: 11.5, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}
                >
                  {entry.value.toLocaleString('id-ID')}
                </Typography.Text>
              </div>
              <div
                style={{
                  width: '100%',
                  height: 4,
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
  )
}
