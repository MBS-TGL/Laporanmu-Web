import { useState } from 'react'
import { App, Button, Empty, Popconfirm, theme } from 'antd'
import { EditOutlined, EyeOutlined, InboxOutlined, TeamOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { StudentMultiSelect } from '../../../shared/components/StudentSelect'
import { formatDisplayName } from '../../../shared/utils/displayName'
import type { AchievementGroup } from '../achievementGroups'
import type { Achievement } from '../../extras/api'

interface AchievementMembersModalProps {
  group: AchievementGroup
  canWrite: boolean
  canDelete: boolean
  adding: boolean
  archiving: boolean
  onClose: () => void
  onAdd: (studentIds: string[]) => void
  onRemove: (row: Achievement) => void
  /** Aksi per anggota; dipakai juga oleh kartu mobile. */
  onDetail?: (row: Achievement) => void
  onEdit?: (row: Achievement) => void
}

/**
 * Kelola anggota satu lomba. `group` harus berasal dari daftar tanpa filter
 * agar seluruh anggota terlihat walau tabel sedang disaring pencarian.
 */
export function AchievementMembersModal({
  group,
  canWrite,
  canDelete,
  adding,
  archiving,
  onClose,
  onAdd,
  onRemove,
  onDetail,
  onEdit,
}: AchievementMembersModalProps) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const [picked, setPicked] = useState<string[]>([])

  const memberIds = new Set(group.rows.map((row) => row.student_id))
  // Santri yang sudah menjadi anggota tidak perlu ditambahkan lagi.
  const newIds = picked.filter((id) => !memberIds.has(id))

  const submit = () => {
    if (newIds.length === 0) {
      message.warning('Pilih santri yang belum menjadi anggota')
      return
    }
    onAdd(newIds)
    setPicked([])
  }

  return (
    <AppModal
      open
      title="Kelola Peserta"
      subtitle={`${group.title} · ${dayjs(group.achievedAt).format('DD MMM YYYY')}`}
      icon={<TeamOutlined />}
      onCancel={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button onClick={onClose}>Tutup</Button>
        </div>
      }
      destroyOnHidden
      width={520}
    >
      <div style={{ fontSize: 12, fontWeight: 600, color: token.colorTextTertiary }}>
        ANGGOTA ({group.rows.length})
      </div>
      <div style={{ marginTop: 6 }}>
        {group.rows.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada anggota" />
        ) : (
          group.rows.map((row) => (
            <div
              key={row.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 0',
                borderBottom: `1px solid ${token.colorBorderSecondary}`,
              }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  title={row.students?.name ?? undefined}
                  style={{
                    fontWeight: 600,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {formatDisplayName(row.students?.name ?? '—')}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: token.colorTextTertiary,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {[row.students?.nis, row.students?.classes?.name].filter(Boolean).join(' · ') ||
                    '—'}
                </div>
              </div>
              {onDetail && (
                <Button
                  type="text"
                  aria-label={`Lihat detail ${row.students?.name ?? 'santri'}`}
                  icon={<EyeOutlined />}
                  onClick={() => onDetail(row)}
                />
              )}
              {onEdit && canWrite && (
                <Button
                  type="text"
                  aria-label={`Edit prestasi ${row.students?.name ?? 'santri'}`}
                  icon={<EditOutlined />}
                  onClick={() => onEdit(row)}
                />
              )}
              {canDelete && (
                <Popconfirm
                  title="Keluarkan santri ini?"
                  description="Prestasi santri ini dihapus dari rekap dan tetap tersimpan sebagai arsip."
                  okText="Ya, Keluarkan"
                  cancelText="Batal"
                  onConfirm={() => onRemove(row)}
                >
                  <Button
                    type="text"
                    danger
                    aria-label={`Keluarkan ${row.students?.name ?? 'santri'}`}
                    icon={<InboxOutlined />}
                    loading={archiving}
                  />
                </Popconfirm>
              )}
            </div>
          ))
        )}
      </div>

      {canWrite && (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: token.colorTextTertiary }}>
            TAMBAH SANTRI
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <StudentMultiSelect
                value={picked}
                onChange={setPicked}
                placeholder="Cari santri yang ikut lomba ini"
              />
            </div>
            <Button type="primary" onClick={submit} loading={adding} disabled={newIds.length === 0}>
              Tambah
            </Button>
          </div>
          <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 6 }}>
            Santri yang sudah menjadi anggota otomatis dilewati.
          </div>
        </div>
      )}
    </AppModal>
  )
}
