import { Button, Checkbox, Empty, Pagination, Popconfirm, Skeleton, Tag, theme } from 'antd'
import { MoreOutlined, SwapOutlined } from '@ant-design/icons'
import type { Key } from 'react'
import { formatDisplayName } from '../../../shared/utils/displayName'
import type { Placement } from '../types'

const GENDER_LABEL: Record<string, string> = { L: 'Laki-laki', P: 'Perempuan' }
const GENDER_COLOR: Record<string, string> = { L: 'geekblue', P: 'magenta' }

interface PlacementsListMobileProps {
  rows: Placement[]
  loading: boolean
  canWrite: boolean
  selectedKeys: Key[]
  onSelectChange: (keys: Key[]) => void
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number, pageSize: number) => void
  onMoveOne: (id: string) => void
  onEvict: (ids: string[]) => void
}

/**
 * Penempatan asrama versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya server-paginated dan punya seleksi massal. Checkbox WAJIB ikut:
 * bilah "Tempatkan / Kosongkan" hanya muncul saat ada baris terpilih, jadi
 * tanpa checkbox fitur itu hilang total di ponsel.
 *
 * Paginasi diurus halaman, bukan komponen ini: `CardList` akan memotong array
 * yang sudah hanya berisi satu halaman dari server.
 */
export function PlacementsListMobile({
  rows,
  loading,
  canWrite,
  selectedKeys,
  onSelectChange,
  page,
  pageSize,
  total,
  onPageChange,
  onMoveOne,
  onEvict,
}: PlacementsListMobileProps) {
  const { token } = theme.useToken()
  const selected = new Set(selectedKeys.map(String))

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
        description="Tidak ada santri yang cocok dengan filter"
      />
    )
  }

  return (
    <div>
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <Checkbox
                checked={selected.has(row.id)}
                aria-label={`Pilih santri ${formatDisplayName(row.name)}`}
                onChange={(e) =>
                  onSelectChange(
                    e.target.checked
                      ? [...selectedKeys, row.id]
                      : selectedKeys.filter((key) => String(key) !== row.id),
                  )
                }
              />
              <span
                style={{
                  minWidth: 0,
                  flex: 1,
                  fontSize: 13,
                  fontWeight: 600,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {formatDisplayName(row.name)}
              </span>
              {row.dorms?.name ? (
                <Tag color="green" style={{ marginInlineEnd: 0 }}>
                  {formatDisplayName(row.dorms.name)}
                </Tag>
              ) : (
                <Tag style={{ marginInlineEnd: 0 }}>Belum ditempatkan</Tag>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '2px 14px',
                fontSize: 11.5,
                color: token.colorTextSecondary,
                paddingLeft: 24,
              }}
            >
              <span>
                <span style={{ color: token.colorTextTertiary }}>Kelas: </span>
                {row.classes?.name ?? '—'}
              </span>
              {row.gender && (
                <Tag color={GENDER_COLOR[row.gender]} style={{ marginInlineEnd: 0 }}>
                  {GENDER_LABEL[row.gender] ?? row.gender}
                </Tag>
              )}
            </div>

            {canWrite && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4, marginTop: 2 }}>
                <Button
                  icon={<SwapOutlined />}
                  onClick={() => onMoveOne(row.id)}
                  style={{ minHeight: 44 }}
                >
                  {row.dorm_id ? 'Pindah' : 'Tempatkan'}
                </Button>
                {row.dorm_id && (
                  <Popconfirm
                    title="Kosongkan penempatan santri ini?"
                    onConfirm={() => onEvict([row.id])}
                    okText="Kosongkan"
                    cancelText="Batal"
                  >
                    <Button
                      type="text"
                      icon={<MoreOutlined />}
                      aria-label={`Kosongkan penempatan ${formatDisplayName(row.name)}`}
                      style={{ minWidth: 44, height: 44 }}
                    />
                  </Popconfirm>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {total > pageSize && (
        <Pagination
          simple
          current={page}
          pageSize={pageSize}
          total={total}
          onChange={onPageChange}
          style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}
        />
      )}
    </div>
  )
}
