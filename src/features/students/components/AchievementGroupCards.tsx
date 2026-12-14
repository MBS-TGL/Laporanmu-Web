import { Button, Card, Checkbox, Empty, Pagination, Spin, Tag, theme } from 'antd'
import {
  DeleteOutlined,
  EditOutlined,
  InboxOutlined,
  PlusOutlined,
  TeamOutlined,
  UndoOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { ACHIEVEMENT_CATEGORY_META, ACHIEVEMENT_LEVEL_LABEL } from '../achievementMeta'
import type { AchievementGroup } from '../achievementGroups'

interface AchievementGroupCardsProps {
  groups: AchievementGroup[]
  loading: boolean
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  canWrite: boolean
  canDelete: boolean
  hasActiveFilters: boolean
  selectedKeys: string[]
  onToggleSelect?: (key: string, checked: boolean) => void
  /** Mode arsip: aksi jadi Pulihkan/Hapus permanen, bukan Ubah/Arsip. */
  archived?: boolean
  onRestore?: (group: AchievementGroup) => void
  onHardDelete?: (group: AchievementGroup) => void
  onMembers: (group: AchievementGroup) => void
  onEdit: (group: AchievementGroup) => void
  onArchive: (group: AchievementGroup) => void
  onReset: () => void
  onCreate: () => void
}

/** Daftar lomba untuk ponsel: satu kartu = satu lomba + anggotanya. */
export function AchievementGroupCards({
  groups,
  loading,
  page,
  pageSize,
  total,
  onPageChange,
  canWrite,
  canDelete,
  hasActiveFilters,
  selectedKeys,
  onToggleSelect,
  archived = false,
  onRestore,
  onHardDelete,
  onMembers,
  onEdit,
  onArchive,
  onReset,
  onCreate,
}: AchievementGroupCardsProps) {
  const { token } = theme.useToken()

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '40px 0' }}>
        <Spin />
      </div>
    )
  }

  if (groups.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={
          hasActiveFilters ? 'Tidak ada prestasi yang cocok dengan filter' : 'Belum ada prestasi'
        }
      >
        {hasActiveFilters ? (
          <Button onClick={onReset}>Reset filter</Button>
        ) : canWrite ? (
          <Button type="primary" icon={<PlusOutlined />} onClick={onCreate}>
            Tambah Prestasi
          </Button>
        ) : undefined}
      </Empty>
    )
  }

  return (
    <>
      <div style={{ display: 'grid', gap: 10 }}>
        {groups.map((group) => {
          const meta = ACHIEVEMENT_CATEGORY_META[group.category] ?? ACHIEVEMENT_CATEGORY_META.lainnya
          const names = group.rows.map((row) => row.students?.name ?? '—')
          const shown = names.slice(0, 3).join(', ')
          const rest = names.length - 3
          return (
            <Card
              key={group.key}
              size="small"
              style={{ borderColor: token.colorBorderSecondary, borderRadius: 10 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', gap: 6, minWidth: 0 }}>
                  {onToggleSelect && (
                    <div style={{ display: 'grid', placeItems: 'center', minWidth: 44 }}>
                      <Checkbox
                        checked={selectedKeys.includes(group.key)}
                        onChange={(event) => onToggleSelect(group.key, event.target.checked)}
                        aria-label={`Pilih ${group.title}`}
                      />
                    </div>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{group.title}</div>
                    <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
                      {group.rows.length} santri
                      {shown ? ` · ${shown}` : ''}
                      {rest > 0 ? ` +${rest}` : ''}
                    </div>
                  </div>
                </div>
                <Tag color={meta.color} style={{ marginInlineEnd: 0, flexShrink: 0 }}>
                  {meta.label}
                </Tag>
              </div>

              <div
                style={{ marginTop: 8, fontSize: 12, color: token.colorTextSecondary, lineHeight: 1.5 }}
              >
                {dayjs(group.achievedAt).format('DD MMM YYYY')}
                {group.level ? ` · ${ACHIEVEMENT_LEVEL_LABEL[group.level] ?? group.level}` : ''}
                {group.rank ? ` · ${group.rank}` : ''}
                {group.organizer ? ` · ${group.organizer}` : ''}
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'flex-end',
                  gap: 4,
                  marginTop: 10,
                }}
              >
                {!archived && (
                  <Button
                    type="text"
                    icon={<TeamOutlined />}
                    onClick={() => onMembers(group)}
                    style={{ height: 44 }}
                  >
                    Peserta
                  </Button>
                )}
                {archived ? (
                  <>
                    {canWrite && onRestore && (
                      <Button
                        type="text"
                        icon={<UndoOutlined />}
                        onClick={() => onRestore(group)}
                        style={{ height: 44 }}
                      >
                        Pulihkan
                      </Button>
                    )}
                    {canDelete && onHardDelete && (
                      <Button
                        type="text"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => onHardDelete(group)}
                        style={{ height: 44 }}
                      >
                        Hapus
                      </Button>
                    )}
                  </>
                ) : (
                    <>
                      {canWrite && (
                        <Button
                          type="text"
                          icon={<EditOutlined />}
                          onClick={() => onEdit(group)}
                          style={{ height: 44 }}
                        >
                          Ubah
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          type="text"
                          danger
                          icon={<InboxOutlined />}
                          onClick={() => onArchive(group)}
                          style={{ height: 44 }}
                        >
                          Arsip
                        </Button>
                      )}
                    </>
                  )}
              </div>
            </Card>
          )
        })}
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
    </>
  )
}
