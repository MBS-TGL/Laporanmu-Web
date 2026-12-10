import { Button, Dropdown, Progress, Tag } from 'antd'
import { DeleteOutlined, EditOutlined, MoreOutlined, TeamOutlined } from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { formatRoleCounts, summarizeMembers } from '../memberRoles'
import type { HalaqahGroup } from '../types'

interface GroupsListMobileProps {
  rows: HalaqahGroup[]
  loading: boolean
  canWrite: boolean
  canDelete: boolean
  canManageMembers: boolean
  hasFilters: boolean
  scoped: boolean
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onOpenMembers: (group: HalaqahGroup) => void
  onEdit: (group: HalaqahGroup) => void
  onDelete: (id: string) => void
}

/**
 * Daftar halaqah versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya enam kolom dengan `scroll={{ x: true }}`, dan kolom Anggota sudah
 * memuat tiga informasi sekaligus (jumlah, progres kapasitas, komposisi peran).
 * Di 390px kolom itu yang paling penting justru paling sering terpotong.
 * Kartu memberi nama sebagai judul, lalu kapasitas dan komposisi sebagai field
 * agar tetap terbaca tanpa gulir horizontal.
 */
export function GroupsListMobile({
  rows,
  loading,
  canWrite,
  canDelete,
  canManageMembers,
  hasFilters,
  scoped,
  page,
  pageSize,
  onPageChange,
  onOpenMembers,
  onEdit,
  onDelete,
}: GroupsListMobileProps) {
  return (
    <CardList<HalaqahGroup>
      items={rows}
      getKey={(group) => group.id}
      loading={loading}
      emptyText={
        hasFilters
          ? 'Tidak ada halaqah yang cocok dengan filter'
          : scoped
            ? 'Kamu belum ditunjuk sebagai musyrif kelompok halaqah. Hubungi admin untuk ditugaskan.'
            : 'Belum ada halaqah'
      }
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(group) => {
        const summary = summarizeMembers(group.members)
        const count = summary.total
        const pct = group.capacity > 0 ? Math.min(100, Math.round((count / group.capacity) * 100)) : 0
        const roles = formatRoleCounts(summary)
        const hasActions = canManageMembers || canWrite || canDelete

        return (
          <CardRow
            title={group.name}
            subtitle={group.schedule ?? undefined}
            badge={
              group.gender ? (
                <Tag color={group.gender === 'L' ? 'blue' : 'magenta'} style={{ marginInlineEnd: 0 }}>
                  {group.gender === 'L' ? 'Putra' : 'Putri'}
                </Tag>
              ) : undefined
            }
            fields={[
              { label: 'Musyrif', value: group.employees?.name ?? '—' },
              { label: 'Tempat', value: group.place ?? '—' },
              { label: 'Anggota', value: group.capacity > 0 ? `${count} / ${group.capacity}` : String(count) },
              ...(roles ? [{ label: 'Komposisi', value: roles }] : []),
            ]}
            onClick={() => onOpenMembers(group)}
            actions={
              <>
                {group.capacity > 0 && (
                  <div style={{ flex: 1, minWidth: 90, alignSelf: 'center' }}>
                    <Progress
                      percent={pct}
                      size="small"
                      showInfo={false}
                      strokeColor={pct >= 100 ? '#f43f5e' : undefined}
                      style={{ marginBottom: 0 }}
                    />
                  </div>
                )}
                {hasActions && (
                  <Dropdown
                    trigger={['click']}
                    placement="bottomRight"
                    menu={{
                      items: [
                        ...(canManageMembers
                          ? [
                              {
                                key: 'members',
                                icon: <TeamOutlined />,
                                label: 'Kelola anggota',
                                onClick: () => onOpenMembers(group),
                              },
                            ]
                          : []),
                        ...(canWrite
                          ? [
                              {
                                key: 'edit',
                                icon: <EditOutlined />,
                                label: 'Edit halaqah',
                                onClick: () => onEdit(group),
                              },
                            ]
                          : []),
                        ...(canDelete
                          ? [
                              {
                                key: 'delete',
                                icon: <DeleteOutlined />,
                                label: 'Hapus halaqah',
                                danger: true,
                                onClick: () => onDelete(group.id),
                              },
                            ]
                          : []),
                      ],
                    }}
                  >
                    <Button
                      type="text"
                      icon={<MoreOutlined />}
                      aria-label={`Aksi untuk halaqah ${group.name}`}
                      style={{ minWidth: 44, height: 44 }}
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
