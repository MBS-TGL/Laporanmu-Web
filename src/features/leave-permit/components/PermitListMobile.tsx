import { Button, Checkbox, Dropdown, Modal, theme } from 'antd'
import {
  CheckCircleOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  MoreOutlined,
  PrinterOutlined,
  SendOutlined,
  StopOutlined,
  WhatsAppOutlined,
} from '@ant-design/icons'
import { StatusTag } from '../../../shared/components/StatusTag'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { effectiveStatus, STATUS_META } from '../permitUtils'
import type { LeavePermit } from '../types'
import type { PermitColumnHandlers } from './PermitColumns'

interface PermitListMobileProps {
  permits: LeavePermit[]
  selectedIds: string[]
  setSelectedIds: (ids: string[]) => void
  canWrite: boolean
  canDelete: boolean
  handlers: PermitColumnHandlers
  modal: ReturnType<typeof Modal.useModal>[0]
}

function formatDeadline(value: string): string {
  return `${new Date(value).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })} ${new Date(
    value,
  ).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`
}

/**
 * Daftar izin keluar versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya enam kolom ditambah kolom aksi `fixed: 'right'`; di 390px yang
 * terbaca hanya nama santri. Kartu menyusun hal yang menentukan tindakan:
 * siapa, ke mana, sampai kapan, dan statusnya.
 *
 * Menu aksinya **memakai handler yang sama** dengan tabel (`PermitColumnHandlers`)
 * supaya konfirmasi pembatalan/penghapusan tidak punya dua implementasi.
 */
export function PermitListMobile({
  permits,
  selectedIds,
  setSelectedIds,
  canWrite,
  canDelete,
  handlers,
  modal,
}: PermitListMobileProps) {
  const { token } = theme.useToken()
  const selected = new Set(selectedIds)

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {permits.map((p) => {
        const status = effectiveStatus(p)
        const meta = STATUS_META[status]
        const overdue = status === 'overdue'
        const phone = p.phone ?? p.student?.phone ?? null
        const active = ['issued', 'departed', 'overdue'].includes(p.status)

        const items = [
          { key: 'detail', icon: <EyeOutlined />, label: 'Detail' },
          { key: 'print', icon: <PrinterOutlined />, label: 'Cetak Surat' },
          { key: 'wa', icon: <WhatsAppOutlined />, label: 'Kirim WA', disabled: !phone },
          { type: 'divider' as const },
          ...(p.status === 'issued' && canWrite
            ? [{ key: 'depart', icon: <SendOutlined />, label: 'Proses Berangkat' }]
            : []),
          ...(['departed', 'overdue'].includes(p.status) && canWrite
            ? [{ key: 'return', icon: <CheckCircleOutlined />, label: 'Proses Kembali' }]
            : []),
          ...(active && canWrite ? [{ key: 'edit', icon: <EditOutlined />, label: 'Edit' }] : []),
          ...(canWrite ? [{ key: 'reissue', icon: <CopyOutlined />, label: 'Izin Ulang' }] : []),
          ...(active && canWrite
            ? [{ key: 'cancel', icon: <StopOutlined />, label: 'Batalkan', danger: true }]
            : []),
          ...(canDelete ? [{ key: 'delete', icon: <DeleteOutlined />, label: 'Hapus', danger: true }] : []),
        ]

        return (
          <div
            key={p.id}
            style={{
              display: 'flex',
              gap: 10,
              padding: 12,
              borderRadius: 10,
              border: `1px solid ${overdue ? token.colorErrorBorder : token.colorBorderSecondary}`,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ display: 'grid', placeItems: 'start', minWidth: 24, paddingTop: 2 }}>
              <Checkbox
                checked={selected.has(p.id)}
                onChange={(e) =>
                  setSelectedIds(
                    e.target.checked ? [...selectedIds, p.id] : selectedIds.filter((id) => id !== p.id),
                  )
                }
                aria-label={`Pilih izin ${p.student?.name ?? ''}`}
              />
            </div>

            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                    {p.student?.name ? formatDisplayName(p.student.name) : '—'}
                  </div>
                  <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                    {p.student?.registration_code}
                    {p.student?.classes?.name ? ` · ${p.student.classes.name}` : ''}
                  </div>
                </div>
                <StatusTag color={meta.color}>{meta.label}</StatusTag>
              </div>

              <div style={{ marginTop: 4, fontSize: 12.5, color: token.colorText }}>
                {p.destination || '—'}
                {p.purpose ? (
                  <span style={{ color: token.colorTextTertiary }}> · {p.purpose}</span>
                ) : null}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 12px', fontSize: 11.5, color: token.colorTextSecondary }}>
                <span>
                  Keluar{' '}
                  {new Date(p.leave_date).toLocaleDateString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
                <span style={{ color: overdue ? token.colorError : undefined }}>
                  Batas {formatDeadline(p.return_deadline)}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                <Dropdown
                  trigger={['click']}
                  placement="bottomRight"
                  menu={{
                    onClick: ({ key }) => {
                      if (key === 'detail') handlers.onDetail(p)
                      else if (key === 'print') handlers.onPrint(p)
                      else if (key === 'wa') handlers.onWa(p)
                      else if (key === 'depart') handlers.onDepart(p)
                      else if (key === 'return') handlers.onReturn(p)
                      else if (key === 'edit') handlers.onEdit(p)
                      else if (key === 'reissue') handlers.onReissue(p)
                      else if (key === 'cancel') {
                        modal.confirm({
                          title: 'Batalkan izin ini?',
                          content: 'Status akan berubah menjadi dibatalkan.',
                          okText: 'Batalkan',
                          okButtonProps: { danger: true },
                          cancelText: 'Batal',
                          onOk: () => handlers.onCancel(p),
                        })
                      } else if (key === 'delete') {
                        modal.confirm({
                          title: 'Hapus permanen izin ini?',
                          content: 'Data izin akan dihapus dan tidak bisa dikembalikan.',
                          okText: 'Hapus',
                          okButtonProps: { danger: true },
                          cancelText: 'Batal',
                          onOk: () => handlers.onDelete(p),
                        })
                      }
                    },
                    items,
                  }}
                >
                  <Button
                    type="text"
                    icon={<MoreOutlined />}
                    aria-label={`Aksi untuk izin ${p.student?.name ?? ''}`}
                    style={{ minWidth: 44, height: 44 }}
                  />
                </Dropdown>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
