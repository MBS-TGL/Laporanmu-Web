import { Button, Empty, Popconfirm, Skeleton, theme } from 'antd'
import { DeleteOutlined, EditOutlined } from '@ant-design/icons'
import type { CocurricularDim } from '../api'

interface DimensionsListMobileProps {
  rows: CocurricularDim[]
  loading: boolean
  canWrite: boolean
  canDelete: boolean
  onEdit: (dim: CocurricularDim) => void
  onDelete: (id: string) => void
}

/**
 * Daftar dimensi kokurikuler versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya kecil, tapi `scroll={{ x: true }}` tetap membuat kolom aksi
 * terdorong keluar layar di 390px. Urutan ditampilkan sebagai nomor di depan
 * judul, bukan kolom sendiri.
 */
export function DimensionsListMobile({
  rows,
  loading,
  canWrite,
  canDelete,
  onEdit,
  onDelete,
}: DimensionsListMobileProps) {
  const { token } = theme.useToken()

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: 10 }}>
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} active paragraph={{ rows: 1 }} />
        ))}
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="Belum ada dimensi kokurikuler — tambahkan dimensi pertama"
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((dim) => (
        <div
          key={dim.id}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: 12,
            border: `1px solid ${token.colorBorderSecondary}`,
            borderRadius: 10,
            background: token.colorBgContainer,
          }}
        >
          <span
            style={{
              flexShrink: 0,
              minWidth: 24,
              fontSize: 12,
              fontWeight: 700,
              color: token.colorTextTertiary,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {dim.sort_order ?? 0}
          </span>
          <span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600 }}>
            {dim.name}
          </span>
          {(canWrite || canDelete) && (
            <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
              {canWrite && (
                <Button
                  type="text"
                  icon={<EditOutlined />}
                  aria-label={`Ubah dimensi ${dim.name}`}
                  onClick={() => onEdit(dim)}
                  style={{ minWidth: 44, height: 44 }}
                />
              )}
              {canDelete && (
                <Popconfirm
                  title="Hapus dimensi ini?"
                  description="Nilai kokurikuler yang sudah terinput sebelumnya tidak otomatis hilang."
                  onConfirm={() => onDelete(dim.id)}
                  okText="Hapus"
                  cancelText="Batal"
                >
                  <Button
                    type="text"
                    danger
                    icon={<DeleteOutlined />}
                    aria-label={`Hapus dimensi ${dim.name}`}
                    style={{ minWidth: 44, height: 44 }}
                  />
                </Popconfirm>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
