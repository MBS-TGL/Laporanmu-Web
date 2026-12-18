import { Avatar, Button, Checkbox, Dropdown, Popconfirm, theme } from 'antd'
import {
  DeleteOutlined,
  EditOutlined,
  IdcardOutlined,
  MoreOutlined,
  PushpinFilled,
  PushpinOutlined,
  WhatsAppOutlined,
} from '@ant-design/icons'
import { waLink } from '../../students/wa'
import { StatusTag } from '../../../shared/components/StatusTag'
import { CardList } from '../../../shared/components/CardList'
import { EMPLOYEE_STATUS_META } from '../status'
import type { Employee, EmployeeStatus } from '../types'

const MASK = '••••••'

interface EmployeeListMobileProps {
  rows: Employee[]
  loading: boolean
  emptyText: string
  privacy: boolean
  canWrite: boolean
  canDelete: boolean
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onDetail: (row: Employee) => void
  onEdit: (row: Employee) => void
  onTogglePin: (row: Employee) => void
  onDelete: (id: string) => void
  /** Ubah status cepat; handler yang sama dengan tabel (quickStatus). */
  onStatusChange: (row: Employee, status: EmployeeStatus) => void
  /**
   * Seleksi untuk aksi massal. Tabel membawa checkbox per baris + seleksi
   * lintas halaman; kartu harus punya jalan yang sama, kalau tidak WA massal,
   * ekspor terpilih, dan hapus massal hilang di ponsel.
   */
  selectedIds: string[]
  onToggleSelect: (id: string, selected: boolean) => void
}

/**
 * Daftar guru sebagai kartu ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya tujuh kolom dengan **lima ikon aksi** per baris (sematkan, detail,
 * WhatsApp, edit, hapus). Di 390px hanya nama dan email yang terbaca, sementara
 * lima ikon itu berjejer sebagai target sentuh yang saling berdekatan.
 *
 * Kartu mempertahankan dua aksi yang paling sering dipakai sebagai tombol
 * berlabel (detail, WhatsApp) dan memindahkan sisanya ke menu. Hapus tetap
 * memakai Popconfirm dengan teks yang sama seperti tabel.
 */
export function EmployeeListMobile({
  rows,
  loading,
  emptyText,
  privacy,
  canWrite,
  canDelete,
  page,
  pageSize,
  onPageChange,
  onDetail,
  onEdit,
  onTogglePin,
  onDelete,
  onStatusChange,
  selectedIds,
  onToggleSelect,
}: EmployeeListMobileProps) {
  const { token } = theme.useToken()
  const selected = new Set(selectedIds)

  const statusTag = (row: Employee) => {
    const meta = EMPLOYEE_STATUS_META[row.status]
    const tag = (
      <StatusTag color={meta.color} icon={meta.icon}>
        {meta.label}
      </StatusTag>
    )
    if (!canWrite) return tag
    return (
      <Dropdown
        trigger={['click']}
        menu={{
          items: (['active', 'inactive', 'on_leave'] as EmployeeStatus[])
            .filter((s) => s !== row.status)
            .map((s) => ({ key: s, label: `Jadi ${EMPLOYEE_STATUS_META[s].label}` })),
          onClick: ({ key }) => onStatusChange(row, key as EmployeeStatus),
        }}
      >
        <span style={{ cursor: 'pointer' }} title="Ketuk untuk ganti status">
          {tag}
        </span>
      </Dropdown>
    )
  }

  return (
    <CardList<Employee>
      items={rows}
      getKey={(row) => row.id}
      loading={loading}
      emptyText={emptyText}
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(row) => (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            padding: 12,
            borderRadius: 10,
            border: `1px solid ${row.is_pinned ? token.colorWarningBorder : token.colorBorderSecondary}`,
            background: row.is_pinned ? token.colorWarningBg : token.colorBgContainer,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <div style={{ display: 'grid', placeItems: 'center', minWidth: 28, paddingTop: 6 }}>
              <Checkbox
                checked={selected.has(row.id)}
                onChange={(e) => onToggleSelect(row.id, e.target.checked)}
                aria-label={`Pilih ${row.name}`}
              />
            </div>
            <Avatar
              size={34}
              src={privacy ? undefined : row.photo_url || undefined}
              style={{
                background: token.colorPrimaryBg,
                color: token.colorPrimaryTextActive,
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {privacy ? '*' : row.name.charAt(0).toUpperCase()}
            </Avatar>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Button
                  type="link"
                  onClick={() => onDetail(row)}
                  style={{ padding: 0, height: 'auto', fontWeight: 600, fontSize: 13.5 }}
                >
                  {row.name}
                </Button>
                {row.is_pinned && <PushpinFilled style={{ color: token.colorWarning, fontSize: 11 }} />}
              </div>
              {row.email && (
                <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                  {privacy ? MASK : row.email}
                </div>
              )}
            </div>
            <div style={{ flexShrink: 0 }}>{statusTag(row)}</div>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '2px 12px',
              fontSize: 11.5,
              color: token.colorTextSecondary,
            }}
          >
            <span>NBM {privacy && row.nbm ? MASK : row.nbm || '—'}</span>
            <span>{row.subject || 'Mapel belum diisi'}</span>
            <span>{privacy ? MASK : row.phone || 'Nomor belum ada'}</span>
            {row.join_date && (
              <span>Gabung {new Date(row.join_date).toLocaleDateString('id-ID')}</span>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 4 }}>
            <Button
              size="small"
              icon={<IdcardOutlined />}
              onClick={() => onDetail(row)}
              style={{ height: 44 }}
            >
              Detail
            </Button>
            <Button
              size="small"
              icon={<WhatsAppOutlined />}
              disabled={!row.phone || privacy}
              onClick={() => row.phone && window.open(waLink(row.phone), '_blank', 'noopener')}
              style={{ height: 44 }}
            >
              WA
            </Button>
            <Dropdown
              trigger={['click']}
              placement="bottomRight"
              menu={{
                items: [
                  {
                    key: 'pin',
                    icon: row.is_pinned ? <PushpinFilled /> : <PushpinOutlined />,
                    label: row.is_pinned ? 'Lepas sematan' : 'Sematkan ke atas',
                  },
                  ...(canWrite
                    ? [{ key: 'edit', icon: <EditOutlined />, label: 'Edit data guru' }]
                    : []),
                ],
                onClick: ({ key }) => {
                  if (key === 'pin') onTogglePin(row)
                  else if (key === 'edit') onEdit(row)
                },
              }}
            >
              <Button
                type="text"
                icon={<MoreOutlined />}
                aria-label={`Aksi lain untuk ${row.name}`}
                style={{ minWidth: 44, height: 44 }}
              />
            </Dropdown>
            {canDelete && (
              <Popconfirm
                title="Hapus pegawai ini?"
                description="Data akan ditandai terhapus (soft delete)."
                onConfirm={() => onDelete(row.id)}
                okText="Ya, Hapus"
                cancelText="Batal"
              >
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label={`Hapus ${row.name}`}
                  style={{ minWidth: 44, height: 44 }}
                />
              </Popconfirm>
            )}
          </div>
        </div>
      )}
    />
  )
}
