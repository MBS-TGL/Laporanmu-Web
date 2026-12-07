import { Button, Dropdown, Tag, theme } from 'antd'
import { DeleteOutlined, EditOutlined, MoreOutlined, OrderedListOutlined } from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'
import type { CurriculumCp } from '../../documents/api'

interface CurriculumListMobileProps {
  rows: CurriculumCp[]
  loading: boolean
  canWrite: boolean
  canDelete: boolean
  hasFilters: boolean
  tpCountMap: Map<string, number>
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onManageTp: (cp: CurriculumCp) => void
  onEdit: (cp: CurriculumCp) => void
  onDelete: (id: string) => void
  deletingId?: string | null
}

/**
 * Daftar CP versi ponsel (docs/UI-PATTERN.md §8). Deskripsi capaian panjang dan
 * kolom "TP" tidak terbaca di tabel 390px; kartu memberi baris sendiri.
 */
export function CurriculumListMobile({
  rows,
  loading,
  canWrite,
  canDelete,
  hasFilters,
  tpCountMap,
  page,
  pageSize,
  onPageChange,
  onManageTp,
  onEdit,
  onDelete,
  deletingId,
}: CurriculumListMobileProps) {
  const { token } = theme.useToken()

  return (
    <CardList
      items={rows}
      getKey={(cp) => cp.id}
      loading={loading}
      flush
      emptyText={hasFilters ? 'Tidak ada CP yang cocok dengan filter' : 'Belum ada capaian pembelajaran'}
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(row) => {
        const count = tpCountMap.get(row.id) ?? 0
        const moreItems = [
          ...(canWrite
            ? [{ key: 'edit', icon: <EditOutlined />, label: 'Edit CP', onClick: () => onEdit(row) }]
            : []),
          ...(canDelete
            ? [
                {
                  key: 'delete',
                  icon: <DeleteOutlined />,
                  label: 'Hapus CP',
                  danger: true,
                  onClick: () => onDelete(row.id),
                },
              ]
            : []),
        ]
        return (
          <CardRow
            title={row.subject}
            subtitle={`Fase ${row.phase}${row.sort_order ? ` · Urutan ${row.sort_order}` : ''}`}
            badge={
              <>
                <Tag color={count > 0 ? 'blue' : 'default'} style={{ marginInlineEnd: 0 }}>
                  {count} TP
                </Tag>
                {count === 0 && (
                  <Tag color="warning" style={{ marginInlineEnd: 0 }}>
                    Belum ada TP
                  </Tag>
                )}
              </>
            }
            fields={row.description ? [{ label: 'Capaian', value: row.description }] : undefined}
            actions={
              <>
                <Button
                  size="small"
                  icon={<OrderedListOutlined />}
                  onClick={() => onManageTp(row)}
                >
                  Kelola TP
                </Button>
                {moreItems.length > 0 && (
                  <Dropdown menu={{ items: moreItems }} trigger={['click']}>
                    <Button
                      type="text"
                      icon={<MoreOutlined />}
                      aria-label={`Aksi untuk CP ${row.subject}`}
                      loading={deletingId === row.id}
                      style={{ minWidth: 44, height: 44, color: token.colorTextSecondary }}
                    />
                  </Dropdown>
                )}
              </>
            }
          />
        )
      }}
    />
  )
}
