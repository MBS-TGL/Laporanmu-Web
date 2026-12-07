import { Button, Dropdown, Switch, Tag, theme } from 'antd'
import { EditOutlined, MoreOutlined, DeleteOutlined } from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { StatusTag } from '../../../shared/components/StatusTag'
import type { Subject } from '../types'

interface SubjectListMobileProps {
  rows: Subject[]
  loading: boolean
  canWrite: boolean
  canDelete: boolean
  hasFilters: boolean
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onEdit: (subject: Subject) => void
  onDelete: (subject: Subject) => void
  onToggleActive: (subject: Subject) => void
  togglingId?: string | null
}

/**
 * Daftar mapel versi ponsel (docs/UI-PATTERN.md §8). Tabel mapel punya delapan
 * kolom; di 390px hasilnya hanya gulir horizontal. Kartu menyusun hal yang sama
 * secara vertikal: nama + kode, kelompok/fase/KurMer, JP, lalu aksi.
 */
export function SubjectListMobile({
  rows,
  loading,
  canWrite,
  canDelete,
  hasFilters,
  page,
  pageSize,
  onPageChange,
  onEdit,
  onDelete,
  onToggleActive,
  togglingId,
}: SubjectListMobileProps) {
  const { token } = theme.useToken()

  return (
    <CardList
      items={rows}
      getKey={(s) => s.id}
      loading={loading}
      flush
      emptyText={hasFilters ? 'Tidak ada mapel yang cocok dengan filter' : 'Belum ada mata pelajaran'}
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(row) => {
        const meta = [row.phase ? `Fase ${row.phase}` : null, row.curriculum_group ? `KurMer ${row.curriculum_group}` : null]
          .filter(Boolean)
          .join(' · ')
        const moreItems = [
          ...(canWrite
            ? [{ key: 'edit', icon: <EditOutlined />, label: 'Edit mapel', onClick: () => onEdit(row) }]
            : []),
          ...(canDelete
            ? [
                {
                  key: 'delete',
                  icon: <DeleteOutlined />,
                  label: 'Hapus mapel',
                  danger: true,
                  onClick: () => onDelete(row),
                },
              ]
            : []),
        ]
        return (
          <CardRow
            title={
              canWrite ? (
                <Button
                  type="link"
                  onClick={() => onEdit(row)}
                  style={{ padding: 0, height: 'auto', fontWeight: 600, fontSize: 13 }}
                >
                  {row.name}
                </Button>
              ) : (
                row.name
              )
            }
            subtitle={[row.code, row.category].filter(Boolean).join(' · ') || undefined}
            meta={<span style={{ fontWeight: 600 }}>{row.weekly_hours} JP</span>}
            badge={
              <>
                <StatusTag color={row.is_active ? 'success' : undefined}>
                  {row.is_active ? 'Aktif' : 'Nonaktif'}
                </StatusTag>
                {meta && <Tag style={{ marginInlineEnd: 0 }}>{meta}</Tag>}
              </>
            }
            fields={[
              ...(row.kkm != null ? [{ label: 'KKM', value: row.kkm }] : []),
              ...(row.description ? [{ label: 'Deskripsi', value: row.description }] : []),
            ]}
            actions={
              <>
                {canWrite && (
                  <Switch
                    size="small"
                    checked={row.is_active}
                    checkedChildren="Aktif"
                    unCheckedChildren="Off"
                    loading={togglingId === row.id}
                    onChange={() => onToggleActive(row)}
                    aria-label={`Aktifkan ${row.name}`}
                  />
                )}
                {moreItems.length > 0 && (
                  <Dropdown menu={{ items: moreItems }} trigger={['click']}>
                    <Button
                      type="text"
                      icon={<MoreOutlined />}
                      aria-label={`Aksi untuk mapel ${row.name}`}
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
