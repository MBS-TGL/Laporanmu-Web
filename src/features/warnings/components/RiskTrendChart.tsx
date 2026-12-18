import { theme } from 'antd'
import type { RiskTrendPoint } from '../api'

interface RiskTrendChartProps {
  points: RiskTrendPoint[]
  loading?: boolean
}

const SERIES = [
  { key: 'violations', label: 'Pelanggaran', token: 'colorError' },
  { key: 'absences', label: 'Alpa', token: 'colorInfo' },
  { key: 'health_visits', label: 'Kesehatan', token: 'colorWarning' },
] as const

/**
 * Grafik batang bertumpuk murni CSS — tiga sinyal per hari tanpa menambah
 * recharts ke chunk halaman Peringatan Dini.
 */
export function RiskTrendChart({ points, loading = false }: RiskTrendChartProps) {
  const { token } = theme.useToken()
  const max = Math.max(...points.map((point) => point.total), 1)
  const empty = points.length === 0

  return (
    <div>
      <div
        role="img"
        aria-label={
          empty
            ? 'Tren sinyal risiko kosong'
            : `Grafik tren ${points.length} hari, puncak ${max} sinyal per hari`
        }
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 2,
          height: 132,
          padding: '4px 0 0',
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
          overflowX: 'auto',
          opacity: loading ? 0.55 : 1,
        }}
      >
        {empty ? (
          <div style={{ width: '100%', textAlign: 'center', color: token.colorTextTertiary, fontSize: 12 }}>
            Belum ada data tren
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, minWidth: '100%', flex: 1, height: '100%' }}>
            {points.map((point) => {
              const heightPct = point.total > 0 ? Math.max((point.total / max) * 100, 4) : 2
              return (
                <div
                  key={point.day}
                  title={`${point.day}: ${point.total} sinyal · ${point.violations} pelanggaran, ${point.absences} alpa, ${point.health_visits} kesehatan`}
                  style={{
                    flex: 1,
                    minWidth: 4,
                    height: '100%',
                    display: 'flex',
                    alignItems: 'flex-end',
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: `${heightPct}%`,
                      display: 'flex',
                      flexDirection: 'column-reverse',
                      borderRadius: '3px 3px 0 0',
                      overflow: 'hidden',
                      background: point.total > 0 ? undefined : token.colorBorderSecondary,
                    }}
                  >
                    {SERIES.map((series) => {
                      const value = point[series.key]
                      if (value <= 0) return null
                      const share = value / point.total
                      return (
                        <div
                          key={series.key}
                          style={{
                            height: `${share * 100}%`,
                            minHeight: 2,
                            background: token[series.token],
                          }}
                        />
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginTop: 6,
          fontSize: 11,
          color: token.colorTextTertiary,
        }}
      >
        <span>{points[0]?.day.slice(5) ?? ''}</span>
        <span>{points[Math.floor(points.length / 2)]?.day.slice(5) ?? ''}</span>
        <span>{points[points.length - 1]?.day.slice(5) ?? ''}</span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
        {SERIES.map((series) => (
          <span key={series.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: token.colorTextSecondary }}>
            <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: token[series.token] }} />
            {series.label}
          </span>
        ))}
      </div>
    </div>
  )
}
