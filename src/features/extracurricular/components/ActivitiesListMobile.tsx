import { Button, Checkbox, Dropdown, Tag, theme } from 'antd'
import {
  DeleteOutlined,
  EditOutlined,
  MoreOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { resolveActivityIcon } from '../activityIcons'
import type { Activity } from '../types'

function memberCount(activity: Activity): number {
  return activity.members?.[0]?.count ?? 0
}

interface ActivitiesListMobileProps {
  rows: Activity[]
  loading: boolean
  canWrite: boolean
  canDelete: boolean
  hasFilters: boolean
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  selectedIds: string[]
  onSelectChange: (ids: string[]) => void
  onOpenMembers: (activity: Activity) => void
  onEdit: (activity: Activity) => void
  onDelete: (id: string) => void
}

/**
 * Daftar ekstrakurikuler versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya lima kolom dengan `scroll: { x: true }` dan tiga ikon aksi per
 * baris. Checkbox seleksi WAJIB ikut supaya `ActionBar` (arsip massal) tetap
 * ada di ponsel — tanpa baris terpilih, bar itu tidak pernah dirender.
 */
export function ActivitiesListMobile({
  rows,
  loading,
  canWrite,
  canDelete,
  hasFilters,
  page,
  pageSize,
  onPageChange,
  selectedIds,
  onSelectChange,
  onOpenMembers,
  onEdit,
  onDelete,
}: ActivitiesListMobileProps) {
  const { token } = theme.useToken()
  const selected = new Set(selectedIds)

  return (
    <CardList<Activity>
      items={rows}
      getKey={(activity) => activity.id}
      loading={loading}
      emptyText={
        hasFilters
          ? 'Tidak ada kegiatan yang cocok dengan filter'
          : 'Belum ada ekstrakurikuler. Tambahkan kegiatan pertama, lalu kelola anggotanya.'
      }
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(activity) => {
        const Icon = resolveActivityIcon(activity.icon, activity.name).Icon
        return (
          <CardRow
          title={
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              {canWrite && (
                <Checkbox
                  checked={selected.has(activity.id)}
                  aria-label={`Pilih kegiatan ${activity.name}`}
                  onChange={(e) =>
                    onSelectChange(
                      e.target.checked
                        ? [...selectedIds, activity.id]
                        : selectedIds.filter((id) => id !== activity.id),
                    )
                  }
                />
              )}
              <span
                aria-hidden
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 24,
                  height: 24,
                  borderRadius: 7,
                  background: token.colorPrimaryBg,
                  color: token.colorPrimary,
                  fontSize: 13,
                  flexShrink: 0,
                }}
              >
                <Icon />
              </span>
              <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {activity.name}
              </span>
            </div>
          }
          subtitle={activity.description ?? undefined}
          badge={
            activity.employees?.name ? (
              <Tag style={{ marginInlineEnd: 0 }}>{activity.employees.name}</Tag>
            ) : (
              <Tag color="warning" style={{ marginInlineEnd: 0 }}>
                Tanpa pembina
              </Tag>
            )
          }
          fields={[
            { label: 'Jadwal', value: activity.schedule ?? '—' },
            { label: 'Tempat', value: activity.place ?? '—' },
            { label: 'Anggota', value: `${memberCount(activity)} orang` },
          ]}
          onClick={() => onOpenMembers(activity)}
          actions={
            <>
              <Button
                icon={<TeamOutlined />}
                aria-label={`Kelola anggota ${activity.name}`}
                onClick={() => onOpenMembers(activity)}
                style={{ minHeight: 44 }}
              >
                Anggota
              </Button>
              {(canWrite || canDelete) && (
                <Dropdown
                  trigger={['click']}
                  placement="bottomRight"
                  menu={{
                    items: [
                      ...(canWrite
                        ? [
                            {
                              key: 'edit',
                              icon: <EditOutlined />,
                              label: 'Edit kegiatan',
                              onClick: () => onEdit(activity),
                            },
                          ]
                        : []),
                      ...(canDelete
                        ? [
                            {
                              key: 'delete',
                              icon: <DeleteOutlined />,
                              label: 'Arsipkan kegiatan',
                              danger: true,
                              onClick: () => onDelete(activity.id),
                            },
                          ]
                        : []),
                    ],
                  }}
                >
                  <Button
                    type="text"
                    icon={<MoreOutlined />}
                    aria-label={`Aksi lain untuk kegiatan ${activity.name}`}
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
