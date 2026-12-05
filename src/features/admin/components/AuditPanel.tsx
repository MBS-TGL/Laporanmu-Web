import type { ReactNode } from 'react'
import { Alert, Button, Empty, Grid, Input, Select, Table, theme, type TableColumnsType } from 'antd'
import { ReloadOutlined, SearchOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { Badge, Panel } from '../ui'
import { actionTone } from '../auditGroups'
import { TABLE_LABELS } from '../api'
import { AuditDetail } from './AuditDetail'
import { AuditListMobile } from './AuditListMobile'
import type { AuditLog } from '../types'

export interface AuditFilterValues {
  action?: string
  table?: string
  user?: string
  search: string
  recordId?: string
}

interface AuditPanelProps {
  rows: AuditLog[]
  total: number
  loading: boolean
  isError: boolean
  errorMessage?: string
  onRetry: () => void
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  /** Ringkasan range yang sedang tampil, mis. "1-20 dari 340". */
  renderFooter: ReactNode
  filters: AuditFilterValues
  onFilterChange: (updates: Partial<AuditFilterValues>) => void
  onSearchInput: (value: string) => void
  searchInput: string
  actionOptions: { value: string; label: string }[]
  profiles: { value: string; label: string }[]
  profilesLoading: boolean
  /** Ada filter aktif: kosong berarti "tidak cocok", bukan "belum ada data". */
  filtered: boolean
}

/**
 * Panel daftar jejak audit: toolbar filter, tabel desktop, daftar kartu ponsel.
 *
 * Struktur mengikuti pola Pengguna: judul + hitungan di header panel, filter
 * pada barisnya sendiri di bawah header. Tanpa pemisahan itu, header panel
 * berdesakan saat kelima kontrol tampil sekaligus.
 */
export function AuditPanel({
  rows,
  total,
  loading,
  isError,
  errorMessage,
  onRetry,
  page,
  pageSize,
  onPageChange,
  renderFooter,
  filters,
  onFilterChange,
  onSearchInput,
  searchInput,
  actionOptions,
  profiles,
  profilesLoading,
  filtered,
}: AuditPanelProps) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const columns: TableColumnsType<AuditLog> = [
    {
      title: 'Waktu',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 130,
      render: (v: string) => (
        <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 12.5 }}>
          {dayjs(v).format('DD/MM/YYYY HH:mm')}
        </span>
      ),
    },
    {
      title: 'Aksi',
      key: 'action',
      width: 100,
      render: (_, log) => (
        <Badge tone={actionTone(log.action)} mono>
          {log.action}
        </Badge>
      ),
    },
    {
      title: 'Subjek',
      key: 'subject',
      render: (_, log) => (
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13, color: token.colorText }}>
            {log.table_name ? (TABLE_LABELS[log.table_name] ?? log.table_name) : '—'}
          </div>
          {log.record_id && (
            <code
              style={{
                fontSize: 11,
                color: token.colorTextTertiary,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              }}
            >
              {log.record_id.slice(0, 8)}
            </code>
          )}
        </div>
      ),
    },
    {
      title: 'Pelaku',
      key: 'actor',
      width: 170,
      render: (_, log) => (
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13, color: token.colorText }}>{log.actor_name ?? 'Sistem'}</div>
          {log.actor_role && (
            <div style={{ fontSize: 11.5, color: token.colorTextSecondary }}>{log.actor_role}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Sumber',
      dataIndex: 'source',
      key: 'source',
      width: 110,
      render: (v: string) => (
        <Badge variant="outline" mono>
          {v}
        </Badge>
      ),
    },
  ]

  return (
    <Panel
      title={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          Jejak Audit
          <Badge mono>{total.toLocaleString('id-ID')}</Badge>
        </span>
      }
      description="Klik baris untuk membuka detail forensik"
      footer={renderFooter}
      flush
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 8,
          padding: '10px 14px',
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
          background: token.colorFillQuaternary,
        }}
      >
        <Input
          placeholder="Cari pelaku, tabel, atau aksi"
          allowClear
          prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
          value={searchInput}
          onChange={(e) => onSearchInput(e.target.value)}
          aria-label="Cari jejak audit"
          style={{ flex: '1 1 220px', minWidth: 0, maxWidth: isMobile ? '100%' : 320 }}
        />
        <Select
          placeholder="Aksi"
          allowClear
          value={filters.action}
          onChange={(v) => onFilterChange({ action: v ?? undefined })}
          options={actionOptions}
          aria-label="Filter aksi"
          style={{ flex: '1 1 120px', minWidth: 110 }}
        />
        <Select
          placeholder="Tabel"
          allowClear
          showSearch
          optionFilterProp="label"
          value={filters.table}
          onChange={(v) => onFilterChange({ table: v ?? undefined })}
          options={Object.entries(TABLE_LABELS).map(([value, label]) => ({ value, label }))}
          aria-label="Filter tabel"
          style={{ flex: '1 1 140px', minWidth: 120 }}
        />
        <Select
          placeholder="Pelaku"
          allowClear
          showSearch
          optionFilterProp="label"
          value={filters.user}
          onChange={(v) => onFilterChange({ user: v ?? undefined })}
          loading={profilesLoading}
          options={profiles}
          aria-label="Filter pelaku"
          style={{ flex: '1 1 180px', minWidth: 150 }}
        />
        <Input
          placeholder="Record ID"
          allowClear
          value={filters.recordId ?? ''}
          onChange={(e) => onFilterChange({ recordId: e.target.value.trim() || undefined })}
          aria-label="Filter Record ID"
          style={{ flex: '1 1 140px', minWidth: 120 }}
        />
      </div>

      {isError ? (
        <div style={{ padding: 16 }}>
          <Alert
            type="error"
            showIcon
            message="Gagal memuat jejak audit"
            description={
              errorMessage ?? 'Entri audit tidak bisa diambil dari server. Data yang tampil belum tentu lengkap.'
            }
            action={
              <Button size="small" icon={<ReloadOutlined />} onClick={onRetry}>
                Coba lagi
              </Button>
            }
          />
        </div>
      ) : isMobile ? (
        <AuditListMobile
          logs={rows}
          loading={loading}
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={onPageChange}
          filtered={filtered}
        />
      ) : (
        <Table<AuditLog>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={rows}
          loading={loading}
          scroll={{ x: 760 }}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: false,
            onChange: onPageChange,
          }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  filtered
                    ? 'Tidak ada entri yang cocok dengan filter.'
                    : 'Belum ada aktivitas audit yang tercatat.'
                }
              />
            ),
          }}
          expandable={{
            expandRowByClick: true,
            expandedRowRender: (log) => (
              <div style={{ padding: '4px 8px 8px' }}>
                <AuditDetail log={log} />
              </div>
            ),
          }}
        />
      )}
    </Panel>
  )
}
