import { Button, Empty, Popconfirm, Skeleton, Tag, theme } from 'antd'
import { DeleteOutlined, EditOutlined, FallOutlined, RiseOutlined } from '@ant-design/icons'
import { StatusTag } from '../../../shared/components/StatusTag'
import { formatPoints, pointTagColor } from '../pointRuleMeta'
import type { PointRule } from '../types'

interface RulesListMobileProps {
  rows: PointRule[]
  loading: boolean
  canWrite: boolean
  canDelete: boolean
  hasFilters: boolean
  onEdit: (rule: PointRule) => void
  onDelete: (id: string) => void
}

/**
 * Daftar aturan poin versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya lima kolom dengan `scroll={{ x: true }}`; di 390px nama aturan dan
 * poin adalah dua hal yang dibaca, sementara kategori dan tipe terdorong keluar.
 * Paginasi diurus pemanggil karena daftar ini disaring di server.
 */
export function RulesListMobile({
  rows,
  loading,
  canWrite,
  canDelete,
  hasFilters,
  onEdit,
  onDelete,
}: RulesListMobileProps) {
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
        description={hasFilters ? 'Tidak ada aturan yang cocok dengan filter' : 'Belum ada aturan poin'}
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((rule) => (
        <div
          key={rule.id}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            padding: 12,
            border: `1px solid ${token.colorBorderSecondary}`,
            borderRadius: 10,
            background: token.colorBgContainer,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
            <div
              style={{
                minWidth: 0,
                flex: 1,
                fontSize: 13,
                fontWeight: 600,
                color: token.colorText,
              }}
            >
              {rule.name}
            </div>
            <StatusTag
              color={pointTagColor(rule.points)}
              icon={rule.points < 0 ? <FallOutlined /> : <RiseOutlined />}
            >
              {formatPoints(rule.points)}
            </StatusTag>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            {rule.category && (
              <Tag style={{ marginInlineEnd: 0 }}>{rule.category}</Tag>
            )}
            <span style={{ fontSize: 11.5, color: token.colorTextSecondary }}>
              {rule.is_negative ? 'Pelanggaran' : 'Prestasi'}
            </span>
          </div>

          {(canWrite || canDelete) && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4, marginTop: 2 }}>
              {canWrite && (
                <Button
                  type="text"
                  icon={<EditOutlined />}
                  aria-label={`Ubah aturan ${rule.name}`}
                  onClick={() => onEdit(rule)}
                  style={{ minWidth: 44, height: 44 }}
                />
              )}
              {canDelete && (
                <Popconfirm
                  title="Hapus aturan poin ini?"
                  description="Aturan akan ditandai terhapus; catatan poin lama tetap tersimpan."
                  onConfirm={() => onDelete(rule.id)}
                  okText="Hapus"
                  cancelText="Batal"
                >
                  <Button
                    type="text"
                    danger
                    icon={<DeleteOutlined />}
                    aria-label={`Hapus aturan ${rule.name}`}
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
