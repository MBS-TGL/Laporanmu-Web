import { Button, Dropdown, Empty, Popconfirm, Progress, Skeleton, Space, Tag, theme } from 'antd'
import { DeleteOutlined, EditOutlined, MoreOutlined } from '@ant-design/icons'
import { StatusTag } from '../../../shared/components/StatusTag'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { GENDER_COLOR, GENDER_LABEL, STATUS_META, occupancyStroke } from '../meta'
import type { Dorm, DormGender, DormStatus } from '../types'

interface DormListMobileProps {
  rows: Dorm[]
  loading: boolean
  occupancyMap: Map<string, number>
  leadersMap: Map<string, { ketua: string[]; mudabbir: string[] }>
  canWrite: boolean
  canDelete: boolean
  hasFilters: boolean
  onDetail: (dorm: Dorm) => void
  onEdit: (dorm: Dorm) => void
  onDelete: (dorm: Dorm) => void
}

/**
 * Daftar kamar versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabel kamar memuat lima kolom termasuk progress okupansi; di 390px hanya
 * kolom nama yang terbaca. Kartu menyusun hal yang sama secara vertikal:
 * nama + gender, okupansi (bar + angka), status, musyrif, lalu aksi.
 *
 * Aksi per kartu: satu target utama (nama membuka detail) dan menu `⋯`
 * untuk edit/hapus, bukan dua ikon telanjang bersebelahan.
 */
export function DormListMobile({
  rows,
  loading,
  occupancyMap,
  leadersMap,
  canWrite,
  canDelete,
  hasFilters,
  onDetail,
  onEdit,
  onDelete,
}: DormListMobileProps) {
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
        description={hasFilters ? 'Tidak ada kamar yang cocok dengan filter' : 'Belum ada kamar'}
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((row) => {
        const occupied = occupancyMap.get(row.id) ?? 0
        const pct = row.capacity > 0 ? Math.min(100, Math.round((occupied / row.capacity) * 100)) : 0
        const over = occupied > row.capacity
        const autoFull = row.status === 'active' && row.capacity > 0 && occupied >= row.capacity
        const leaders = leadersMap.get(row.id)
        const leaderParts: string[] = []
        if (leaders?.ketua.length)
          leaderParts.push(`Ketua: ${leaders.ketua.map((n) => formatDisplayName(n)).join(', ')}`)
        if (leaders?.mudabbir.length)
          leaderParts.push(`Mudabbir: ${leaders.mudabbir.map((n) => formatDisplayName(n)).join(', ')}`)

        const moreItems = [
          ...(canWrite
            ? [{ key: 'edit', icon: <EditOutlined />, label: 'Edit kamar', onClick: () => onEdit(row) }]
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
              border: `1px solid ${token.colorBorderSecondary}`,
              borderRadius: 10,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <Button
                    type="link"
                    onClick={() => onDetail(row)}
                    style={{ padding: 0, height: 'auto', fontWeight: 600, fontSize: 14 }}
                  >
                    {formatDisplayName(row.name)}
                  </Button>
                  {row.gender && (
                    <StatusTag color={GENDER_COLOR[row.gender as DormGender]}>
                      {GENDER_LABEL[row.gender as DormGender] ?? row.gender}
                    </StatusTag>
                  )}
                </div>
                {(row.building || row.floor) && (
                  <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
                    {[row.building, row.floor ? `Lantai ${row.floor}` : null].filter(Boolean).join(' · ')}
                  </div>
                )}
                <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
                  Musyrif: {row.musyrif?.name ? formatDisplayName(row.musyrif.name) : '-'}
                </div>
                {leaderParts.length > 0 && (
                  <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
                    Pengurus: {leaderParts.join(' · ')}
                  </div>
                )}
              </div>

              {canDelete && (
                <Popconfirm
                  title="Hapus kamar ini?"
                  description={
                    occupied > 0
                      ? `${occupied} penghuni akan dikosongkan dari kamar ini.`
                      : 'Data akan ditandai terhapus (soft delete).'
                  }
                  onConfirm={() => onDelete(row)}
                  okText="Hapus"
                  cancelText="Batal"
                >
                  <Button
                    type="text"
                    danger
                    icon={<DeleteOutlined />}
                    aria-label={`Hapus kamar ${formatDisplayName(row.name)}`}
                    style={{ flexShrink: 0, minWidth: 44, height: 44 }}
                  />
                </Popconfirm>
              )}
              {canWrite && moreItems.length > 0 && (
                <Dropdown menu={{ items: moreItems }} trigger={['click']} placement="bottomRight">
                  <Button
                    type="text"
                    icon={<MoreOutlined />}
                    aria-label={`Aksi untuk kamar ${formatDisplayName(row.name)}`}
                    style={{ flexShrink: 0, minWidth: 44, height: 44 }}
                  />
                </Dropdown>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Progress
                percent={pct}
                showInfo={false}
                size="small"
                style={{ flex: 1, marginBottom: 0 }}
                strokeColor={occupancyStroke(pct)}
              />
              <span
                style={{
                  fontSize: 12.5,
                  fontVariantNumeric: 'tabular-nums',
                  color: over ? token.colorError : token.colorText,
                  fontWeight: over ? 600 : 400,
                  flexShrink: 0,
                }}
              >
                {occupied}/{row.capacity}
              </span>
            </div>

            {row.status && (
              <Space size={4} wrap>
                <StatusTag
                  color={STATUS_META[row.status as DormStatus].color}
                  icon={STATUS_META[row.status as DormStatus].icon}
                >
                  {STATUS_META[row.status as DormStatus].label}
                </StatusTag>
                {autoFull && <Tag color="orange">penuh (otomatis)</Tag>}
                {over && <Tag color="red">lebih {occupied - row.capacity}</Tag>}
              </Space>
            )}
          </div>
        )
      })}
    </div>
  )
}
