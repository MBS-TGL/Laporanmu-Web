import { Button, Dropdown, Empty, Popconfirm, Skeleton, Tag, theme } from 'antd'
import {
  DeleteOutlined,
  EditOutlined,
  HistoryOutlined,
  MoreOutlined,
  SwapOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { StatusTag } from '../../../shared/components/StatusTag'
import { CONDITION_COLORS, CONDITION_OPTIONS } from '../ConditionOptions'
import type { InventoryItem, ItemCondition } from '../types'

interface InventoryListMobileProps {
  rows: InventoryItem[]
  loading: boolean
  canWrite: boolean
  canDelete: boolean
  hasFilters: boolean
  isLow: (item: InventoryItem) => boolean
  onMovement: (item: InventoryItem) => void
  onHistory: (item: InventoryItem) => void
  onEdit: (item: InventoryItem) => void
  onDelete: (id: string) => void
}

/**
 * Daftar inventaris versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya enam kolom (barang, jumlah, kondisi, perolehan, nilai, aksi) dengan
 * empat ikon aksi di setiap baris. Di 390px hanya nama barang yang terbaca,
 * dan empat ikon itu jadi target sentuh yang terlalu rapat.
 *
 * Kartu menyusun hal yang sama vertikal: nama + kode + penanda stok rendah,
 * kategori/lokasi, jumlah, lalu kondisi dan nilai. Aksi utama `Mutasi`
 * berlabel; sisanya di menu.
 */
export function InventoryListMobile({
  rows,
  loading,
  canWrite,
  canDelete,
  hasFilters,
  isLow,
  onMovement,
  onHistory,
  onEdit,
  onDelete,
}: InventoryListMobileProps) {
  const { token } = theme.useToken()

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
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={
          hasFilters ? 'Tidak ada barang yang cocok dengan filter' : 'Belum ada barang inventaris'
        }
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((row) => {
        const low = isLow(row)
        const moreItems = [
          ...(canWrite
            ? [{ key: 'edit', icon: <EditOutlined />, label: 'Edit barang', onClick: () => onEdit(row) }]
            : []),
          { key: 'history', icon: <HistoryOutlined />, label: 'Riwayat mutasi', onClick: () => onHistory(row) },
          ...(canDelete
            ? [
                {
                  key: 'delete',
                  icon: <DeleteOutlined />,
                  label: 'Hapus barang',
                  danger: true,
                  onClick: () => onDelete(row.id),
                },
              ]
            : []),
        ]

        return (
          <div
            key={row.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              padding: 12,
              borderRadius: 10,
              border: `1px solid ${low ? token.colorErrorBorder : token.colorBorderSecondary}`,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 600, fontSize: 13.5 }}>{row.name}</span>
                  {row.code && (
                    <Tag style={{ marginInlineEnd: 0, borderRadius: 6, fontSize: 11 }}>{row.code}</Tag>
                  )}
                  {low && (
                    <Tag color="red" style={{ marginInlineEnd: 0, borderRadius: 6, fontSize: 11 }}>
                      <WarningOutlined /> Stok Rendah
                    </Tag>
                  )}
                </div>
                <div style={{ fontSize: 12, color: token.colorTextTertiary }}>
                  {[row.category, row.location].filter(Boolean).join(' · ') || '—'}
                </div>
              </div>

              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <span
                  style={{
                    fontWeight: 700,
                    fontSize: 14,
                    fontVariantNumeric: 'tabular-nums',
                    color: low ? token.colorError : token.colorText,
                  }}
                >
                  {row.quantity}
                </span>
                {row.unit && (
                  <span style={{ fontSize: 11.5, color: token.colorTextTertiary }}> {row.unit}</span>
                )}
                {low && (
                  <div style={{ fontSize: 10.5, color: token.colorTextTertiary }}>
                    min {row.min_quantity}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <StatusTag color={CONDITION_COLORS[row.condition as ItemCondition]}>
                {CONDITION_OPTIONS.find((c) => c.value === row.condition)?.label ?? row.condition}
              </StatusTag>
              {row.acquired_at && (
                <span style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                  {dayjs(row.acquired_at).format('DD MMM YYYY')}
                </span>
              )}
              {row.price ? (
                <span style={{ fontSize: 11.5, color: token.colorTextSecondary, fontVariantNumeric: 'tabular-nums' }}>
                  {new Intl.NumberFormat('id-ID', {
                    style: 'currency',
                    currency: 'IDR',
                    minimumFractionDigits: 0,
                  }).format(row.price)}
                </span>
              ) : null}
            </div>

            {(canWrite || canDelete) && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 4 }}>
                {canWrite && (
                  <Button size="small" type="primary" ghost icon={<SwapOutlined />} onClick={() => onMovement(row)}>
                    Mutasi
                  </Button>
                )}
                {moreItems.length > 0 && (
                  <Dropdown menu={{ items: moreItems }} trigger={['click']} placement="bottomRight">
                    <Button
                      type="text"
                      icon={<MoreOutlined />}
                      aria-label={`Aksi untuk barang ${row.name}`}
                      style={{ minWidth: 44, height: 44 }}
                    />
                  </Dropdown>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** Dipakai bila pemanggil ingin konfirmasi hapus dari kartu. */
export function InventoryDeleteConfirm({
  children,
  onConfirm,
}: {
  children: React.ReactNode
  onConfirm: () => void
}) {
  return (
    <Popconfirm
      title="Hapus barang ini?"
      onConfirm={onConfirm}
      okText="Hapus"
      cancelText="Batal"
    >
      {children}
    </Popconfirm>
  )
}
