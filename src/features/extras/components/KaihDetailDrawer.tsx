import { Drawer, Empty, Skeleton, Tag, Timeline, Typography, theme } from 'antd'
import dayjs from 'dayjs'
import { useKaihDetail } from '../hooks'
import type { KaihRecapRow } from '../api'

interface KaihDetailDrawerProps {
  open: boolean
  row: KaihRecapRow | null
  from: string
  to: string
  onClose: () => void
}

/** Riwayat harian 7 KAIH seorang santri pada rentang tanggal rekap. */
export function KaihDetailDrawer({ open, row, from, to, onClose }: KaihDetailDrawerProps) {
  const { token } = theme.useToken()
  const detailQuery = useKaihDetail(row?.student_id, from, to, open && Boolean(row))
  const rows = detailQuery.data ?? []

  return (
    <Drawer
      title={row ? `7 KAIH · ${row.name}` : 'Detail 7 KAIH'}
      open={open}
      onClose={onClose}
      size="min(560px, 96vw)"
      destroyOnHidden
      styles={{ body: { padding: 20 } }}
    >
      {row && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          <Tag>{row.nis ?? 'Tanpa NIS'}</Tag>
          <Tag>{row.class_name ?? 'Tanpa kelas'}</Tag>
          <Tag color="blue">{row.days_filled} hari mengisi</Tag>
          <Tag color="purple">{Number(row.total_points).toFixed(2)} poin</Tag>
        </div>
      )}

      {detailQuery.isPending ? (
        <Skeleton active paragraph={{ rows: 6 }} />
      ) : detailQuery.isError ? (
        <Empty description="Gagal memuat detail. Coba lagi." />
      ) : rows.length === 0 ? (
        <Empty description="Belum ada catatan 7 KAIH pada rentang ini" />
      ) : (
        <Timeline
          items={rows.map((log) => ({
            key: log.id,
            children: (
              <div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 600 }}>
                    {dayjs(log.log_date).format('DD MMM YYYY')}
                  </span>
                  <Tag color="purple">{Number(log.total_points).toFixed(2)} poin</Tag>
                  <Tag>{log.filled_count} kegiatan</Tag>
                </div>
                {log.note && (
                  <Typography.Paragraph
                    type="secondary"
                    style={{ fontSize: 12.5, margin: '6px 0 0' }}
                  >
                    {log.note}
                  </Typography.Paragraph>
                )}
                <div style={{ display: 'grid', gap: 2, marginTop: 8 }}>
                  {log.entries.map((e) => (
                    <div
                      key={`${log.id}-${e.item_id}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                        fontSize: 12.5,
                        color: token.colorTextSecondary,
                      }}
                    >
                      <span>{e.label ?? 'Aktivitas lama'}</span>
                      <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {e.value === 3 ? 'Penuh' : e.value === 2 ? 'Ya' : 'Sebagian'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ),
          }))}
        />
      )}
    </Drawer>
  )
}
