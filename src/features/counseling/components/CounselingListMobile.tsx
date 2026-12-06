import { Button, Checkbox, Dropdown, Empty, Skeleton, Tag, theme } from 'antd'
import { DeleteOutlined, EditOutlined, EyeOutlined, MoreOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { StatusTag } from '../../../shared/components/StatusTag'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { CATEGORY_OPTIONS, STATUS_META, URGENCY_META } from '../constants'
import type { CounselingLog, CounselingStatus, CounselingUrgency } from '../types'

interface CounselingListMobileProps {
  rows: CounselingLog[]
  loading: boolean
  canWrite: boolean
  canDelete: boolean
  selectedIds: string[]
  setSelectedIds: (ids: string[]) => void
  /** id sesi yang sedang diproses (status/loading tombol). */
  pendingStatusId?: string | null
  onOpenStudent: (studentId: string) => void
  onDetail: (log: CounselingLog) => void
  onEdit: (log: CounselingLog) => void
  onDelete: (log: CounselingLog) => void
  onToggleStatus: (log: CounselingLog) => void
}

/**
 * Daftar sesi BK versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya tujuh kolom (santri, waktu, konselor, kategori, keluhan, urgensi,
 * status, aksi) dengan `fixed: 'right'` pada kolom aksi. Di 390px, kolom tetap
 * itu menutupi sebagian isi dan sisanya harus digulir horizontal.
 *
 * Urutan kartu mengikuti cara konselor memindai: siapa, kapan, keluhan apa,
 * seberapa mendesak. Aksi utama (`Selesaikan`/`Buka Lagi`) berlabel;
 * detail/edit/hapus masuk menu.
 */
export function CounselingListMobile({
  rows,
  loading,
  canWrite,
  canDelete,
  selectedIds,
  setSelectedIds,
  pendingStatusId,
  onOpenStudent,
  onDetail,
  onEdit,
  onDelete,
  onToggleStatus,
}: CounselingListMobileProps) {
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
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada sesi BK tercatat" />
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((log) => {
        const categoryLabel = CATEGORY_OPTIONS.find((o) => o.value === log.category)?.label
        const urgency = URGENCY_META[log.urgency as CounselingUrgency]
        const status = STATUS_META[log.status as CounselingStatus]

        const moreItems = [
          { key: 'detail', icon: <EyeOutlined />, label: 'Detail sesi', onClick: () => onDetail(log) },
          ...(canWrite
            ? [{ key: 'edit', icon: <EditOutlined />, label: 'Edit sesi', onClick: () => onEdit(log) }]
            : []),
          ...(canDelete
            ? [
                {
                  key: 'delete',
                  icon: <DeleteOutlined />,
                  label: 'Hapus sesi',
                  danger: true,
                  onClick: () => onDelete(log),
                },
              ]
            : []),
        ]

        return (
          <div
            key={log.id}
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
              <div style={{ display: 'grid', placeItems: 'start', minWidth: 24, paddingTop: 2 }}>
                <Checkbox
                  checked={selected.has(log.id)}
                  onChange={(e) =>
                    setSelectedIds(
                      e.target.checked
                        ? [...selectedIds, log.id]
                        : selectedIds.filter((id) => id !== log.id),
                    )
                  }
                  aria-label={`Pilih sesi ${formatDisplayName(log.student_name)}`}
                />
              </div>
            )}

            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Button
                  type="link"
                  onClick={() =>
                    log.student_id ? onOpenStudent(log.student_id) : onDetail(log)
                  }
                  style={{ padding: 0, height: 'auto', fontWeight: 600, fontSize: 13.5 }}
                >
                  {formatDisplayName(log.student_name)}
                </Button>
                <span style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                  {log.class_name ?? '—'} · {dayjs(log.date).format('DD MMM YY')} {log.time}
                </span>
              </div>

              <div
                style={{
                  marginTop: 2,
                  fontSize: 12.5,
                  color: token.colorText,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {log.complaint}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 5 }}>
                {categoryLabel && <Tag style={{ marginInlineEnd: 0 }}>{categoryLabel}</Tag>}
                {urgency && <StatusTag color={urgency.color}>{urgency.label}</StatusTag>}
                {!canWrite && status && <StatusTag color={status.color}>{status.label}</StatusTag>}
                {log.counselor_name && (
                  <span style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                    {log.counselor_name}
                  </span>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, flexShrink: 0 }}>
              {canWrite && (
                <Button
                  size="small"
                  type={log.status === 'in_progress' ? 'primary' : 'default'}
                  ghost={log.status === 'in_progress'}
                  loading={pendingStatusId === log.id}
                  onClick={() => onToggleStatus(log)}
                >
                  {log.status === 'in_progress' ? 'Selesaikan' : 'Buka Lagi'}
                </Button>
              )}
              {moreItems.length > 0 && (
                <Dropdown menu={{ items: moreItems }} trigger={['click']} placement="bottomRight">
                  <Button
                    type="text"
                    icon={<MoreOutlined />}
                    aria-label={`Aksi untuk sesi ${formatDisplayName(log.student_name)}`}
                    style={{ minWidth: 44, height: 44 }}
                  />
                </Dropdown>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
