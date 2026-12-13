import type { Dispatch, SetStateAction } from 'react'
import { App, Button, Checkbox, Dropdown, Empty, Tag, theme } from 'antd'
import {
  EditOutlined,
  EyeOutlined,
  IdcardOutlined,
  InboxOutlined,
  ManOutlined,
  MoreOutlined,
  WomanOutlined,
} from '@ant-design/icons'
import { ClassChip } from '../../../shared/components/ClassChip'
import { StudentName } from '../../../shared/components/StudentName'
import { WhatsAppButton } from '../../../shared/components/WhatsAppButton'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { GENDER_LABEL } from '../status'
import type { Student } from '../types'

interface ActiveCardsProps {
  rows: Student[]
  loading: boolean
  /** Daftar gagal dimuat: jangan tulis "belum ada santri" (UI-PATTERN §10). */
  error?: boolean
  privacy: boolean
  selectedIds: string[]
  setSelectedIds: Dispatch<SetStateAction<string[]>>
  canWrite: boolean
  canDelete: boolean
  actions: {
    onDetail: (s: Student) => void
    onCard: (s: Student) => void
    onEdit: (s: Student) => void
    onDelete: (id: string) => void
  }
}

/** Daftar santri aktif versi ponsel: satu kolom kartu, aksi utama dapat dipetok, sisanya di menu. */
export function ActiveCards({
  rows,
  loading,
  error = false,
  privacy,
  selectedIds,
  setSelectedIds,
  canWrite,
  canDelete,
  actions,
}: ActiveCardsProps) {
  const { token } = theme.useToken()
  const { modal } = App.useApp()
  const selected = new Set(selectedIds)

  if (!loading && rows.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={error ? 'Data santri gagal dimuat' : 'Belum ada santri yang cocok'}
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((row) => {
        const confirmArchive = () =>
          modal.confirm({
            title: 'Arsipkan santri ini?',
            content: `${formatDisplayName(row.name)} akan dipindah ke tab Arsip dan bisa dipulihkan kapan saja.`,
            okText: 'Ya, Arsipkan',
            cancelText: 'Batal',
            onOk: () => actions.onDelete(row.id),
          })
        const moreItems = [
          { key: 'card', icon: <IdcardOutlined />, label: 'Kartu portal', onClick: () => actions.onCard(row) },
          ...(canWrite
            ? [{ key: 'edit', icon: <EditOutlined />, label: 'Edit data', onClick: () => actions.onEdit(row) }]
            : []),
          ...(canDelete ? [{ key: 'archive', icon: <InboxOutlined />, label: 'Arsipkan', onClick: confirmArchive }] : []),
        ]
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
                <ClassChip name={row.classes?.name ?? null} />
                <Tag color={row.total_points < 0 ? 'error' : 'default'} style={{ marginInlineEnd: 0 }}>
                  {row.total_points} poin
                </Tag>
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: token.colorTextTertiary,
                  marginTop: 2,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                {row.gender && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      color: token.colorTextSecondary,
                    }}
                  >
                    {row.gender === 'L' ? (
                      <ManOutlined aria-hidden="true" style={{ color: token.blue }} />
                    ) : (
                      <WomanOutlined aria-hidden="true" style={{ color: token.magenta }} />
                    )}
                    {GENDER_LABEL[row.gender]}
                  </span>
                )}
                {row.gender && <span aria-hidden="true">·</span>}
                <span>
                  {privacy
                    ? 'Data disembunyikan'
                    : (row.registration_code ?? row.nisn ?? 'Tanpa kode registrasi')}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
                <Button
                  type="text"
                  icon={<EyeOutlined />}
                  aria-label={`Lihat detail ${formatDisplayName(row.name)}`}
                  onClick={() => actions.onDetail(row)}
                  style={{ minWidth: 44, height: 44 }}
                />
                <span style={{ display: 'grid', placeItems: 'center', width: 44, height: 44 }}>
                  <WhatsAppButton phone={row.phone} style={{ minWidth: 44, height: 44 }} />
                </span>
                <Dropdown trigger={['click']} placement="bottomRight" menu={{ items: moreItems }}>
                  <Button type="text" icon={<MoreOutlined />} aria-label="Aksi lainnya" style={{ minWidth: 44, height: 44 }} />
                </Dropdown>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
