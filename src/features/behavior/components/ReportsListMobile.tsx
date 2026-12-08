import { Button, Empty, Popconfirm, Skeleton, theme } from 'antd'
import { DeleteOutlined, FallOutlined, RiseOutlined } from '@ant-design/icons'
import { StatusTag } from '../../../shared/components/StatusTag'
import type { BehaviorReport } from '../types'

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

interface ReportsListMobileProps {
  rows: BehaviorReport[]
  loading: boolean
  canDelete: boolean
  /** Daftar server-paginated: halaman dikelola halaman, bukan komponen ini. */
  hasFilters: boolean
  onOpenStudent: (id: string) => void
  onDelete: (id: string) => void
}

/**
 * Catatan poin versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya delapan kolom dengan `scroll={{ x: true }}`. Di 390px santri,
 * poin, dan waktu adalah tiga hal yang benar-benar dibaca; sisanya (kategori,
 * pelapor, catatan) hanya bisa dilihat lewat gulir horizontal.
 *
 * Paginasi tidak dibawa komponen ini: daftar disaring dan dihitung di server,
 * jadi halaman pemanggil yang merender `Pagination` seperti pola
 * `CounselingListMobile`.
 */
export function ReportsListMobile({
  rows,
  loading,
  canDelete,
  hasFilters,
  onOpenStudent,
  onDelete,
}: ReportsListMobileProps) {
  const { token } = theme.useToken()

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: 10 }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} active paragraph={{ rows: 2 }} />
        ))}
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={
          hasFilters
            ? 'Tidak ada catatan yang cocok dengan filter'
            : 'Belum ada catatan poin. Mulai dari Catat Poin.'
        }
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((row) => (
        <div
          key={row.id}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            padding: 12,
            border: `1px solid ${token.colorBorderSecondary}`,
            borderRadius: 10,
            background: token.colorBgContainer,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <button
                type="button"
                onClick={() => row.student && onOpenStudent(row.student.id)}
                disabled={!row.student}
                style={{
                  padding: 0,
                  border: 'none',
                  background: 'none',
                  cursor: row.student ? 'pointer' : 'default',
                  color: token.colorLink,
                  fontSize: 13,
                  fontWeight: 600,
                  textAlign: 'left',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  maxWidth: '100%',
                }}
              >
                {row.student?.name ?? '-'}
              </button>
              <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                {row.student?.registration_code}
              </div>
            </div>
            <StatusTag color={row.points < 0 ? 'red' : 'green'} icon={row.points < 0 ? <FallOutlined /> : <RiseOutlined />}>
              {row.points > 0 ? `+${row.points}` : row.points}
            </StatusTag>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '2px 14px',
              fontSize: 11.5,
              color: token.colorTextSecondary,
            }}
          >
            <span>
              <span style={{ color: token.colorTextTertiary }}>Waktu: </span>
              {formatDateTime(row.reported_at)}
            </span>
            <span>
              <span style={{ color: token.colorTextTertiary }}>Aturan: </span>
              {row.rule?.name ?? '—'}
            </span>
            {row.reporter?.name && (
              <span>
                <span style={{ color: token.colorTextTertiary }}>Pelapor: </span>
                {row.reporter.name}
              </span>
            )}
          </div>

          {row.notes && (
            <div
              style={{
                fontSize: 11.5,
                color: token.colorTextSecondary,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {row.notes}
            </div>
          )}

          {canDelete && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 2 }}>
              <Popconfirm
                title="Hapus catatan ini?"
                description="Poin siswa akan disesuaikan otomatis."
                okText="Hapus"
                cancelText="Batal"
                onConfirm={() => onDelete(row.id)}
              >
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label={`Hapus catatan poin ${row.student?.name ?? ''}`}
                  style={{ minWidth: 44, height: 44 }}
                />
              </Popconfirm>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
