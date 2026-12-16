import { Button, Typography, theme } from 'antd'
import { Panel } from '../ui'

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
