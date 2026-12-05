import type { Dispatch, SetStateAction } from 'react'
import { App, Button, Checkbox, Dropdown, Empty, Tag, theme } from 'antd'
import { EyeOutlined, InboxOutlined, MoreOutlined, UndoOutlined } from '@ant-design/icons'
import { ClassChip } from '../../../shared/components/ClassChip'
import { StudentName } from '../../../shared/components/StudentName'
import { formatDisplayName } from '../../../shared/utils/displayName'
import type { Student } from '../types'

interface AlumniCardsProps {
  rows: Student[]
  loading: boolean
  privacy: boolean
  selectedIds: string[]
  setSelectedIds: Dispatch<SetStateAction<string[]>>
  canWrite: boolean
  canDelete: boolean
  actions: {
    onDetail: (s: Student) => void
    onRevert: (s: Student) => void
    onDelete: (s: Student) => void
  }
}

/** Daftar alumni versi ponsel: satu kolom kartu dengan aksi lanjutan di menu. */
export function AlumniCards({
  rows,
  loading,
  privacy,
  selectedIds,
  setSelectedIds,
  canWrite,
  canDelete,
  actions,
}: AlumniCardsProps) {
  const { token } = theme.useToken()
  const { modal } = App.useApp()
  const selected = new Set(selectedIds)

  if (!loading && rows.length === 0) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada alumni yang cocok" />
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((row) => {
        const confirm = (kind: 'revert' | 'delete') => {
          const isRevert = kind === 'revert'
          const name = formatDisplayName(row.name)
          modal.confirm({
            title: isRevert ? `Kembalikan ${name} menjadi santri aktif?` : `Arsipkan ${name}?`,
            content: isRevert
              ? 'Jejak kelulusan akan dihapus dan santri kembali aktif. Bisa dibatalkan sesaat setelah selesai.'
              : 'Data akan dipindah ke tab Arsip dan bisa dipulihkan kapan saja.',
            okText: isRevert ? 'Ya, Kembalikan' : 'Ya, Arsipkan',
            cancelText: 'Batal',
            onOk: () => (isRevert ? actions.onRevert(row) : actions.onDelete(row)),
          })
        }
        const moreItems = [
          ...(canWrite ? [{ key: 'revert', icon: <UndoOutlined />, label: 'Kembalikan Aktif', onClick: () => confirm('revert') }] : []),
          ...(canDelete ? [{ key: 'delete', icon: <InboxOutlined />, label: 'Arsipkan', onClick: () => confirm('delete') }] : []),
        ]
        const graduated = row.graduated_at
          ? new Date(row.graduated_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
          : '-'
        return (
          <div
            key={row.id}
            style={{
              display: 'flex',
              gap: 8,
              padding: 12,
              border: `1px solid ${token.colorBorderSecondary}`,
              borderRadius: 10,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ display: 'grid', placeItems: 'center', minWidth: 44 }}>
              <Checkbox
                checked={selected.has(row.id)}
                onChange={(e) =>
                  setSelectedIds(e.target.checked ? [...selectedIds, row.id] : selectedIds.filter((id) => id !== row.id))
                }
                aria-label={`Pilih ${formatDisplayName(row.name)}`}
              />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <StudentName
                  name={row.name}
                  masked={privacy}
                  onClick={() => actions.onDetail(row)}
                  style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center' }}
                />
                <ClassChip name={row.last_class?.name ?? row.classes?.name ?? null} />
                <Tag color={row.total_points < 0 ? 'error' : 'default'} style={{ marginInlineEnd: 0 }}>
                  {row.total_points} poin
                </Tag>
              </div>
              <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 2 }}>
                Lulus {row.graduation_year ?? '-'} · {graduated}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
                <Button
                  type="text"
                  icon={<EyeOutlined />}
                  aria-label={`Lihat detail ${formatDisplayName(row.name)}`}
                  onClick={() => actions.onDetail(row)}
                  style={{ minWidth: 44, height: 44 }}
                />
                {moreItems.length > 0 && (
                  <Dropdown trigger={['click']} placement="bottomRight" menu={{ items: moreItems }}>
                    <Button type="text" icon={<MoreOutlined />} aria-label="Aksi lainnya" style={{ minWidth: 44, height: 44 }} />
                  </Dropdown>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
