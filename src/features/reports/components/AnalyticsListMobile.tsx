import { Progress, theme, Typography } from 'antd'
import { CardList, CardRow } from '../../../shared/components/CardList'

export interface AnalyticsClassRow {
  class_id: string | null
  class_name: string | null
  filled: number
  complete: number
}

interface AnalyticsListMobileProps {
  rows: AnalyticsClassRow[]
  loading?: boolean
}

/**
 * Kelengkapan rapor per kelas versi ponsel (UI-PATTERN.md §8). Tabel empat
 * kolom dengan progress bar; di 390px kolom progres terdorong keluar.
 */
export function AnalyticsListMobile({ rows, loading }: AnalyticsListMobileProps) {
  const { token } = theme.useToken()

  return (
    <CardList
      items={rows}
      getKey={(r) => r.class_id ?? r.class_name ?? 'kelas'}
      loading={loading}
      flush
      emptyText="Belum ada rapor untuk tahun ajaran ini"
      renderRow={(row) => {
        const pct = row.filled > 0 ? Math.round((row.complete / row.filled) * 100) : 0
        return (
          <CardRow
            title={row.class_name ?? 'Tanpa kelas'}
            meta={
              <Typography.Text style={{ fontSize: 12.5, fontVariantNumeric: 'tabular-nums' }}>
                {pct}%
              </Typography.Text>
            }
            fields={[
              { label: 'Terisi', value: row.filled },
              { label: 'Lengkap', value: row.complete },
            ]}
            actions={
              <Progress
                percent={pct}
                size="small"
                showInfo={false}
                strokeColor={pct >= 100 ? token.colorSuccess : token.colorPrimary}
                style={{ flex: 1, marginBottom: 0 }}
              />
            }
          />
        )
      }}
    />
  )
}
