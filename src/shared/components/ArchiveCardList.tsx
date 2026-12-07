import type { ReactNode } from 'react'
import { Button, Checkbox, Dropdown, theme } from 'antd'
import { DeleteOutlined, MoreOutlined, UndoOutlined } from '@ant-design/icons'
import { CardList, CardRow } from './CardList'
import { StatusTag } from './StatusTag'

export interface ArchiveCardItem {
  id: string
  title: string
  subtitle?: string | null
  meta?: string | null
  /** Baris label-nilai tambahan (mis. tingkat, wali kelas). */
  fields?: { label: string; value: string }[]
}

interface ArchiveCardListProps {
  items: ArchiveCardItem[]
  loading: boolean
  emptyText: ReactNode
  canWrite: boolean
  canDelete: boolean
  selectedIds: string[]
  onSelect: (ids: string[]) => void
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onRestore: (id: string) => void
  /** Tanpa ini, tombol hapus permanen tidak dirender (mis. arsip kelas). */
  onHardDelete?: (id: string) => void
  restoringId?: string | null
  deletingId?: string | null
}

/**
 * Kartu baris arsip (docs/UI-PATTERN.md §8) — dipakai Santri, Kelas, dan
 * Pegawai supaya ketiga halaman arsip tidak punya tiga bentuk berbeda.
 * Aksi: Pulihkan sebagai aksi utama berlabel; hapus permanen di menu ⋯
 * karena destruktif (anti-slop: jangan merah permanen di setiap baris).
 */
export function ArchiveCardList({
  items,
  loading,
  emptyText,
  canWrite,
  canDelete,
  selectedIds,
  onSelect,
  page,
  pageSize,
  onPageChange,
  onRestore,
  onHardDelete,
  restoringId,
  deletingId,
}: ArchiveCardListProps) {
  const { token } = theme.useToken()
  const selected = new Set(selectedIds)

  return (
    <CardList
      items={items}
      getKey={(row) => row.id}
      loading={loading}
      flush
      emptyText={emptyText}
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(row) => (
        <CardRow
          title={row.title}
          subtitle={row.subtitle ?? undefined}
          meta={row.meta ?? undefined}
          badge={<StatusTag>Diarsipkan</StatusTag>}
          fields={row.fields}
          actions={
            <>
              {canWrite && (
                <Button
                  size="small"
                  icon={<UndoOutlined />}
                  loading={restoringId === row.id}
                  onClick={() => onRestore(row.id)}
                >
                  Pulihkan
                </Button>
              )}
              {canWrite && (
                <Checkbox
                  checked={selected.has(row.id)}
                  onChange={(e) =>
                    onSelect(e.target.checked ? [...selectedIds, row.id] : selectedIds.filter((id) => id !== row.id))
                  }
                  aria-label={`Pilih ${row.title}`}
                  style={{ minWidth: 44, height: 44, display: 'grid', placeItems: 'center' }}
                />
              )}
              {onHardDelete && canDelete && (
                <Dropdown
                  menu={{
                    items: [
                      {
                        key: 'delete',
                        icon: <DeleteOutlined />,
                        label: 'Hapus permanen',
                        danger: true,
                        onClick: () => onHardDelete(row.id),
                      },
                    ],
                  }}
                  trigger={['click']}
                >
                  <Button
                    type="text"
                    icon={<MoreOutlined />}
                    aria-label={`Aksi untuk ${row.title}`}
                    loading={deletingId === row.id}
                    style={{ minWidth: 44, height: 44, color: token.colorTextSecondary }}
                  />
                </Dropdown>
              )}
            </>
          }
        />
      )}
    />
  )
}

