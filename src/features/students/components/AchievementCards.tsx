import { Button, Card, Checkbox, Empty, Pagination, Spin, Tag, theme } from 'antd'
import {
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  InboxOutlined,
  PaperClipOutlined,
  PlusOutlined,
  UndoOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { ACHIEVEMENT_CATEGORY_META, ACHIEVEMENT_LEVEL_LABEL } from '../achievementMeta'
import type { Achievement } from '../../extras/api'

interface AchievementCardsProps {
  rows: Achievement[]
  loading: boolean
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  canWrite: boolean
  canDelete: boolean
  hasActiveFilters: boolean
  /** Tanpa props ini kartu tampil seperti sebelumnya (tanpa pemilihan). */
  selectedIds?: string[]
  onToggleSelect?: (id: string, checked: boolean) => void
  /** Mode arsip: aksi jadi Pulihkan/Hapus permanen, bukan Edit/Arsip. */
  archived?: boolean
  onRestore?: (row: Achievement) => void
  onHardDelete?: (row: Achievement) => void
  onDetail: (row: Achievement) => void
  onEdit: (row: Achievement) => void
  onArchive: (row: Achievement) => void
  onReset: () => void
  onCreate: () => void
}

/** Daftar prestasi untuk ponsel: kartu, paginasi sendiri, target sentuh 44px. */
export function AchievementCards({
  rows,
  loading,
  page,
  pageSize,
  total,
  onPageChange,
  canWrite,
  canDelete,
  hasActiveFilters,
  selectedIds,
  onToggleSelect,
  archived = false,
  onRestore,
  onHardDelete,
  onDetail,
  onEdit,
  onArchive,
  onReset,
  onCreate,
}: AchievementCardsProps) {
  const { token } = theme.useToken()

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '40px 0' }}>
        <Spin />
      </div>
    )
  }

  if (rows.length === 0) {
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
        {rows.map((row) => {
          const meta = ACHIEVEMENT_CATEGORY_META[row.category] ?? ACHIEVEMENT_CATEGORY_META.lainnya
          const checked = selectedIds?.includes(row.id) ?? false
          return (
            <Card
              key={row.id}
              size="small"
              style={{ borderColor: token.colorBorderSecondary, borderRadius: 10 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', gap: 6, minWidth: 0 }}>
                  {onToggleSelect && (
                    <div style={{ display: 'grid', placeItems: 'center', minWidth: 44 }}>
                      <Checkbox
                        checked={checked}
                        onChange={(event) => onToggleSelect(row.id, event.target.checked)}
                        aria-label={`Pilih ${row.title}`}
                      />
                    </div>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{row.students?.name ?? '—'}</div>
                    <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
                      {[row.students?.nis, row.students?.classes?.name]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </div>
                  </div>
                </div>
                <Tag color={meta.color} style={{ marginInlineEnd: 0, flexShrink: 0 }}>
                  {meta.label}
                </Tag>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  minWidth: 0,
                  marginTop: 8,
                  fontSize: 13,
                }}
              >
                <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{row.title}</span>
                {row.attachment_url && (
                  <a
                    href={row.attachment_url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Buka lampiran prestasi"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 44,
                      height: 44,
                      marginInlineStart: 'auto',
                      flexShrink: 0,
                    }}
                  >
                    <PaperClipOutlined />
                  </a>
                )}
              </div>

              <div style={{ marginTop: 6, fontSize: 12, color: token.colorTextSecondary, lineHeight: 1.5 }}>
                {dayjs(row.achieved_at).format('DD MMM YYYY')}
                {row.level ? ` · ${ACHIEVEMENT_LEVEL_LABEL[row.level] ?? row.level}` : ''}
                {row.rank ? ` · ${row.rank}` : ''}
                {row.organizer ? ` · ${row.organizer}` : ''}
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
                <Button
                  type="text"
                  icon={<EyeOutlined />}
                  onClick={() => onDetail(row)}
                  style={{ height: 44 }}
                >
                  Detail
                </Button>
                {archived ? (
                  <>
                    {canWrite && onRestore && (
                      <Button
                        type="text"
                        icon={<UndoOutlined />}
                        onClick={() => onRestore(row)}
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
                        onClick={() => onHardDelete(row)}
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
                          onClick={() => onEdit(row)}
                          style={{ height: 44 }}
                        >
                          Edit
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          type="text"
                          danger
                          icon={<InboxOutlined />}
                          onClick={() => onArchive(row)}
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
