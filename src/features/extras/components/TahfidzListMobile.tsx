import { Button, Empty, Progress, Skeleton, Tag, theme } from 'antd'
import { StarOutlined } from '@ant-design/icons'
import type { TahfidzTarget } from '../api'

interface TahfidzListMobileProps {
  rows: TahfidzTarget[]
  loading: boolean
  saving: boolean
  onMarkNext: (row: TahfidzTarget) => void
}

/**
 * Capaian tahfizh versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Kolom Progres berisi `Progress` selebar 260px dan deretan lencana juz;
 * di 390px keduanya tidak muat berdampingan. Kartu menaruh progres di bawah
 * judul (selebar layar) dan juz tuntas sebagai tag yang membungkus.
 */
export function TahfidzListMobile({
  rows,
  loading,
  saving,
  onMarkNext,
}: TahfidzListMobileProps) {
  const { token } = theme.useToken()

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: 10 }}>
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} active paragraph={{ rows: 2 }} />
        ))}
      </div>
    )
  }

  if (rows.length === 0) {
    return <Empty description="Belum ada target tahfizh pada tahun ajaran ini" />
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((row) => {
        const done = row.completed_juz?.length ?? 0
        const pct = row.target_juz > 0 ? Math.round((done / row.target_juz) * 100) : 0
        const completed = [...(row.completed_juz ?? [])].sort((a, b) => Number(a) - Number(b))
        const allDone = done >= row.target_juz

        return (
          <div
            key={row.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              padding: 12,
              border: `1px solid ${token.colorBorderSecondary}`,
              borderRadius: 10,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 600 }}>
              {row.students?.name ?? row.classes?.name ?? '—'}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Progress
                percent={Math.min(pct, 100)}
                size="small"
                showInfo={false}
                style={{ flex: 1, margin: 0 }}
                strokeColor={pct >= 100 ? token.colorSuccess : token.colorPrimary}
              />
              <span
                style={{
                  fontSize: 11.5,
                  color: token.colorTextSecondary,
                  whiteSpace: 'nowrap',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {done}/{row.target_juz} juz
              </span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {completed.length > 0 ? (
                completed.map((juz) => (
                  <Tag key={juz} color="green" style={{ marginInlineEnd: 0 }}>
                    {juz}
                  </Tag>
                ))
              ) : (
                <span style={{ fontSize: 11.5, color: token.colorTextTertiary }}>Belum ada</span>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 2 }}>
              <Button
                icon={<StarOutlined />}
                onClick={() => onMarkNext(row)}
                disabled={saving || allDone}
                style={{ minHeight: 44 }}
              >
                {allDone ? 'Target tuntas' : 'Tandai juz'}
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
