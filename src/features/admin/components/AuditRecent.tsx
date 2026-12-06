import { Empty, List, Typography, theme } from 'antd'
import dayjs from 'dayjs'
import { Badge, Panel } from '../ui'
import { actionTone, type AuditGroup } from '../auditGroups'
import { TABLE_LABELS } from '../api'

interface AuditRecentProps {
  groups: AuditGroup[]
  loading: boolean
  onOpenAll: () => void
}

/**
 * Audit terbaru dalam SATU baris per entri: waktu, aksi + tabel, pelaku.
 *
 * Sebelumnya memakai `List.Item.Meta` yang selalu menyusun judul dan
 * deskripsi bertumpuk, jadi tiap entri setinggi dua baris (~77px) padahal
 * isinya pendek. Di sini ketiganya duduk sebaris dengan kolom waktu dan
 * pelaku berlebar tetap, sehingga entri ~40px dan kolomnya sejajar.
 */
export function AuditRecent({ groups, loading, onOpenAll }: AuditRecentProps) {
  const { token } = theme.useToken()

  return (
    <Panel
      title="Audit Terbaru"
      description="Kejadian beruntun yang identik diringkas otomatis"
      extra={
        <Typography.Link style={{ fontSize: 12 }} onClick={onOpenAll}>
          Lihat semua
        </Typography.Link>
      }
      flush
    >
      <List
        loading={loading}
        dataSource={groups}
        rowKey="key"
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada aktivitas audit" /> }}
        renderItem={(group) => (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '5px 12px',
              borderTop: `1px dashed ${token.colorBorderSecondary}`,
              minHeight: 34,
            }}
          >
            <span
              style={{
                flexShrink: 0,
                width: 62,
                fontSize: 11.5,
                color: token.colorTextTertiary,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {dayjs(group.latest).format('DD MMM HH:mm')}
            </span>
            <Badge tone={actionTone(group.action)} variant="outline" mono>
              {group.collapsed ? `${group.action} ×${group.count}` : group.action}
            </Badge>
            <span
              style={{
                minWidth: 0,
                flex: 1,
                fontSize: 12,
                color: token.colorTextSecondary,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {group.tableNames.length > 0
                ? (TABLE_LABELS[group.tableNames[0]] ?? group.tableNames[0])
                : 'Tanpa tabel'}
            </span>
            <span
              style={{
                flexShrink: 0,
                maxWidth: '30%',
                fontSize: 11.5,
                color: token.colorTextTertiary,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {group.actors[0]}
            </span>
          </div>
        )}
      />
    </Panel>
  )
}
