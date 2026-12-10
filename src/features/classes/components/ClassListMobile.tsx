import { Button, Checkbox, Dropdown, Empty, Skeleton, Tooltip, theme } from 'antd'
import {
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  IdcardOutlined,
  MoreOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import type { ClassRow } from '../types'

interface ClassListMobileProps {
  rows: ClassRow[]
  loading: boolean
  countsMap: Map<string, { total: number; male: number; female: number }>
  selectedIds: string[]
  setSelectedIds: (ids: string[]) => void
  canWrite: boolean
  canDelete: boolean
  hasFilters: boolean
  onDetail: (cls: ClassRow) => void
  onEdit: (cls: ClassRow) => void
  onDelete: (cls: ClassRow) => void
  onCopy: (name: string) => void
}

/**
 * Daftar kelas versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabel kelas punya enam kolom; di 390px hasilnya hanya gulir horizontal dan
 * kolom Wali/Jumlah tidak pernah terbaca. Kartu menyusun hal yang sama secara
 * vertikal: nama + tingkat, wali, jumlah santri, lalu aksi.
 *
 * Aksi: satu target utama (buka detail lewat nama), sisanya di menu `⋯` —
 * pola yang sama dengan daftar santri, supaya tidak ada empat ikon setara di
 * setiap kartu.
 */
export function ClassListMobile({
  rows,
  loading,
  countsMap,
  selectedIds,
  setSelectedIds,
  canWrite,
  canDelete,
  hasFilters,
  onDetail,
  onEdit,
  onDelete,
  onCopy,
}: ClassListMobileProps) {
  const { token } = theme.useToken()
  const selected = new Set(selectedIds)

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
        description={hasFilters ? 'Tidak ada kelas yang cocok dengan filter' : 'Belum ada kelas'}
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((row) => {
        const g = countsMap.get(row.id)
        const moreItems = [
          { key: 'detail', icon: <IdcardOutlined />, label: 'Lihat detail', onClick: () => onDetail(row) },
          { key: 'copy', icon: <CopyOutlined />, label: 'Salin nama', onClick: () => onCopy(row.name) },
          ...(canWrite
            ? [{ key: 'edit', icon: <EditOutlined />, label: 'Edit kelas', onClick: () => onEdit(row) }]
            : []),
          ...(canDelete
            ? [{ key: 'archive', icon: <DeleteOutlined />, label: 'Arsipkan', danger: true, onClick: () => onDelete(row) }]
            : []),
        ]

        return (
          <div
            key={row.id}
            style={{
              display: 'flex',
              gap: 10,
              padding: 12,
              border: `1px solid ${token.colorBorderSecondary}`,
              borderRadius: 10,
              background: token.colorBgContainer,
            }}
          >
            {canDelete && (
              <div style={{ display: 'grid', placeItems: 'center', minWidth: 24 }}>
                <Checkbox
                  checked={selected.has(row.id)}
                  onChange={(e) =>
                    setSelectedIds(
                      e.target.checked
                        ? [...selectedIds, row.id]
                        : selectedIds.filter((id) => id !== row.id),
                    )
                  }
                  aria-label={`Pilih kelas ${row.name}`}
                />
              </div>
            )}

            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Button
                  type="link"
                  onClick={() => onDetail(row)}
                  style={{ padding: 0, height: 'auto', fontWeight: 600, fontSize: 14 }}
                >
                  {row.name}
                </Button>
                {row.grade && (
                  <span style={{ fontSize: 12, color: token.colorTextTertiary }}>{row.grade}</span>
                )}
                {!row.homeroom_employee_id && (
                  <Tooltip title="Tanpa wali kelas">
                    <WarningOutlined
                      aria-label="Tanpa wali kelas"
                      style={{ color: token.colorWarning, fontSize: 12 }}
                    />
                  </Tooltip>
                )}
              </div>
              {row.major && (
                <div style={{ fontSize: 12, color: token.colorTextTertiary }}>{row.major}</div>
              )}
              <div style={{ marginTop: 3, fontSize: 12, color: token.colorTextSecondary }}>
                Wali: {row.homeroom_employee?.name ?? 'Belum ada'}
              </div>
              <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{g?.total ?? 0}</strong> santri
                {g && g.total > 0 && (
                  <span style={{ color: token.colorTextTertiary }}>
                    {' '}
                    · L {g.male} · P {g.female}
                  </span>
                )}
              </div>
            </div>

            <Dropdown menu={{ items: moreItems }} trigger={['click']} placement="bottomRight">
              <Button
                type="text"
                icon={<MoreOutlined />}
                aria-label={`Aksi untuk kelas ${row.name}`}
                style={{ flexShrink: 0, minWidth: 44, height: 44 }}
              />
            </Dropdown>
          </div>
        )
      })}
    </div>
  )
}
