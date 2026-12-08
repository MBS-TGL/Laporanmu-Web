import { Button, Empty, Popconfirm, Skeleton, Switch, Tag, theme } from 'antd'
import { DeleteOutlined, EditOutlined } from '@ant-design/icons'
import type { KaihItem } from '../api'

interface KaihItemsListMobileProps {
  rows: KaihItem[]
  loading: boolean
  canWrite: boolean
  onEdit: (item: KaihItem) => void
  onDelete: (id: string) => void
  onToggle: (item: KaihItem, active: boolean) => void
}

/**
 * Subkegiatan KAIH versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabel ini hidup di dalam kartu per kebiasaan, dengan kolom `Aktif` berupa
 * `Switch`. Di 390px `scroll: 'max-content'` membuat switch dan aksi terdorong
 * keluar. Kartu menaruh label + poin sebagai identitas dan switch tetap di
 * baris yang sama, karena itu kontrol yang paling sering dipakai.
 */
export function KaihItemsListMobile({
  rows,
  loading,
  canWrite,
  onEdit,
  onDelete,
  onToggle,
}: KaihItemsListMobileProps) {
  const { token } = theme.useToken()

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: 8 }}>
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} active paragraph={{ rows: 1 }} />
        ))}
      </div>
    )
  }

  if (rows.length === 0) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada subkegiatan" />
  }

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {rows.map((item) => (
        <div
          key={item.id}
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
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{item.label}</span>
              {item.is_active === false && (
                <Tag style={{ marginInlineEnd: 0 }}>Nonaktif</Tag>
              )}
            </div>
            <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
              Poin {Number(item.points).toFixed(2)}
            </div>
          </div>

          <Switch
            size="small"
            checked={item.is_active !== false}
            disabled={!canWrite}
            aria-label={`Aktifkan subkegiatan ${item.label}`}
            onChange={(checked) => onToggle(item, checked)}
          />

          {canWrite && (
            <Button
              type="text"
              icon={<EditOutlined />}
              aria-label={`Ubah subkegiatan ${item.label}`}
              onClick={() => onEdit(item)}
              style={{ minWidth: 44, height: 44 }}
            />
          )}
          {canWrite && (
            <Popconfirm
              title="Hapus subkegiatan ini?"
              description="Data KAIH yang sudah diisi tidak ikut terhapus."
              okText="Hapus"
              cancelText="Batal"
              onConfirm={() => onDelete(item.id)}
            >
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                aria-label={`Hapus subkegiatan ${item.label}`}
                style={{ minWidth: 44, height: 44 }}
              />
            </Popconfirm>
          )}
        </div>
      ))}
    </div>
  )
}
