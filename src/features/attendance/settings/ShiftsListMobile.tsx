import { Button, Empty, Popconfirm, Skeleton, Tag, theme } from 'antd'
import { DeleteOutlined, EditOutlined } from '@ant-design/icons'
import type { AttendanceShift } from './types'

const fmt = (v: string | null) => (v ? v.slice(0, 5) : '—')

interface ShiftsListMobileProps {
  rows: AttendanceShift[]
  loading: boolean
  canWrite: boolean
  isEmptySource: boolean
  onEdit: (shift: AttendanceShift) => void
  onDelete: (id: string) => void
}

/**
 * Daftar shift presensi versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Enam kolom dengan `scroll.x`: di 390px hanya nama jadwal yang terbaca, dan
 * tiga kolom pasangan jam (telat/pulang) harus digulir ke samping. Kartu
 * menaruh ketiga pasangan itu sebagai field sehingga terbaca sekaligus.
 */
export function ShiftsListMobile({
  rows,
  loading,
  canWrite,
  isEmptySource,
  onEdit,
  onDelete,
}: ShiftsListMobileProps) {
  const { token } = theme.useToken()

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: 10 }}>
        {Array.from({ length: 3 }).map((_, i) => (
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
          isEmptySource
            ? 'Belum ada jadwal presensi'
            : 'Tidak ada jadwal yang cocok dengan pencarian'
        }
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((shift) => (
        <div
          key={shift.id}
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
            <div style={{ minWidth: 0, flex: 1, fontSize: 13, fontWeight: 600 }}>
              {shift.name}
            </div>
            {shift.is_active ? (
              <Tag color="success" style={{ marginInlineEnd: 0 }}>
                Aktif
              </Tag>
            ) : (
              <Tag style={{ marginInlineEnd: 0 }}>Nonaktif</Tag>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '2px 14px',
              fontSize: 11.5,
              color: token.colorTextSecondary,
            }}
          >
            <span>
              <span style={{ color: token.colorTextTertiary }}>Senin–Kamis: </span>
              {fmt(shift.mon_thu_late)} / {fmt(shift.mon_thu_early)}
            </span>
            <span>
              <span style={{ color: token.colorTextTertiary }}>Jumat: </span>
              {fmt(shift.fri_late)} / {fmt(shift.fri_early)}
            </span>
            <span>
              <span style={{ color: token.colorTextTertiary }}>Sabtu–Minggu: </span>
              {fmt(shift.sat_sun_late)} / {fmt(shift.sat_sun_early)}
            </span>
          </div>

          {canWrite && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4, marginTop: 2 }}>
              <Button
                type="text"
                icon={<EditOutlined />}
                aria-label={`Ubah shift ${shift.name}`}
                onClick={() => onEdit(shift)}
                style={{ minWidth: 44, height: 44 }}
              />
              <Popconfirm
                title="Hapus shift ini?"
                okText="Hapus"
                cancelText="Batal"
                onConfirm={() => onDelete(shift.id)}
              >
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label={`Hapus shift ${shift.name}`}
                  style={{ minWidth: 44, height: 44 }}
                />
              </Popconfirm>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
