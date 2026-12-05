import { Collapse, Empty, Pagination, Skeleton, theme } from 'antd'
import dayjs from 'dayjs'
import { Badge } from '../ui'
import { actionTone } from '../auditGroups'
import { TABLE_LABELS } from '../api'
import { AuditDetail } from './AuditDetail'
import type { AuditLog } from '../types'

interface AuditListMobileProps {
  logs: AuditLog[]
  loading: boolean
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  /** Ada filter aktif: kosong berarti "tidak cocok", bukan "belum ada data". */
  filtered: boolean
}

/**
 * Daftar audit di ponsel sebagai kartu, bukan tabel lima kolom yang di-scroll
 * horizontal. Kolom yang dibuang di tabel kecil (source, record id, IP) tetap
 * tersedia lewat detail yang bisa dibuka per kartu, jadi tidak ada informasi
 * yang hilang, hanya dipindahkan satu ketukan lebih dalam.
 */
export function AuditListMobile({
  logs,
  loading,
  page,
  pageSize,
  total,
  onPageChange,
  filtered,
}: AuditListMobileProps) {
  const { token } = theme.useToken()

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: 10, padding: 14 }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} active paragraph={{ rows: 2 }} />
        ))}
      </div>
    )
  }

  if (logs.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        style={{ padding: 32 }}
        description={
          filtered
            ? 'Tidak ada entri yang cocok dengan filter.'
            : 'Belum ada aktivitas audit yang tercatat.'
        }
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 10, padding: 14 }}>
      {logs.map((log) => (
        <div
          key={log.id}
          style={{
            border: `1px solid ${token.colorBorderSecondary}`,
            borderRadius: 10,
            padding: '10px 12px',
            background: token.colorBgContainer,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Badge tone={actionTone(log.action)} mono>
              {log.action}
            </Badge>
            <span style={{ fontSize: 13, fontWeight: 600, color: token.colorText }}>
              {log.table_name ? (TABLE_LABELS[log.table_name] ?? log.table_name) : '—'}
            </span>
            <span
              style={{
                marginLeft: 'auto',
                fontSize: 12,
                color: token.colorTextTertiary,
                fontVariantNumeric: 'tabular-nums',
                whiteSpace: 'nowrap',
              }}
            >
              {dayjs(log.created_at).format('DD MMM HH:mm')}
            </span>
          </div>
          <div style={{ marginTop: 2, fontSize: 12.5, color: token.colorTextSecondary }}>
            {log.actor_name ?? 'Sistem'}
            {log.actor_role ? ` · ${log.actor_role}` : ''}
          </div>
          <Collapse
            ghost
            size="small"
            style={{ marginTop: 2 }}
            items={[
              {
                key: 'detail',
                label: <span style={{ fontSize: 12.5 }}>Detail forensik</span>,
                // Baris pemicu harus setinggi tap target minimum (R-03), bukan
                // header Collapse bawaan yang hanya setinggi teks.
                styles: { header: { minHeight: 44, alignItems: 'center', padding: '8px 0' } },
                children: <AuditDetail log={log} />,
              },
            ]}
          />
        </div>
      ))}
      {total > pageSize && (
        <Pagination
          simple
          current={page}
          pageSize={pageSize}
          total={total}
          onChange={onPageChange}
          style={{ display: 'flex', justifyContent: 'center', marginTop: 4 }}
        />
      )}
    </div>
  )
}
