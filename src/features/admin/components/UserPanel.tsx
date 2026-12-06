import type { ReactNode } from 'react'
import { Button, Empty, Input, Select, Table, theme, type TableColumnsType, type TableProps } from 'antd'
import { UserAddOutlined } from '@ant-design/icons'
import { Badge, Panel } from '../ui'
import type { AdminProfile } from '../types'

export type LinkFilter = '' | 'linked' | 'unlinked'

interface UserPanelProps {
  canManage: boolean
  isMobile: boolean
  /** Jumlah akun setelah filter — dipakai badge header + ringkasan footer. */
  count: number
  /** Petunjuk kosong: sudah ada filter aktif atau belum. */
  hasFilters: boolean
  search: string
  onSearchChange: (value: string) => void
  roleFilter: string | undefined
  onRoleChange: (value?: string) => void
  linkFilter: LinkFilter
  onLinkChange: (value: LinkFilter) => void
  roleOptions: Array<{ value: string; label: string }>
  onAdd: () => void
  /** Baris chip filter aktif (dirender di atas tabel bila ada). */
  chips?: ReactNode
  /** Bar aksi massal saat ada baris terpilih. */
  bulkBar?: ReactNode
  /** Peringatan tambahan (mis. mengedit akun sendiri). */
  notice?: ReactNode
  columns: TableColumnsType<AdminProfile>
  rowSelection: TableProps<AdminProfile>['rowSelection']
  dataSource: AdminProfile[]
  loading: boolean
  pagination: TableProps<AdminProfile>['pagination']
  /** Konten tabel versi mobile (daftar kartu). */
  mobileList: ReactNode
  /** Rentang baris yang sedang tampil untuk teks footer. */
  rangeStart: number
  rangeEnd: number
}

/**
 * Panel "Akun Pengguna": header (judul + badge + Tambah Akun), baris search &
 * filter sendiri, tabel, lalu footer ringkasan.
 *
 * Dipisah dari `UsersTab` karena blok ini yang paling banyak berubah saat
 * menyesuaikan desain, dan file tab perlu tetap ramping (AGENTS.md aturan 7).
 */
export function UserPanel({
  canManage,
  isMobile,
  count,
  hasFilters,
  search,
  onSearchChange,
  roleFilter,
  onRoleChange,
  linkFilter,
  onLinkChange,
  roleOptions,
  onAdd,
  chips,
  bulkBar,
  notice,
  columns,
  rowSelection,
  dataSource,
  loading,
  pagination,
  mobileList,
  rangeStart,
  rangeEnd,
}: UserPanelProps) {
  const { token } = theme.useToken()

  return (
    <Panel
      title={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          Akun Pengguna
          <Badge mono>{count} akun</Badge>
        </span>
      }
      flush
      extra={
        canManage ? (
          <Button
            type="primary"
            icon={<UserAddOutlined />}
            onClick={onAdd}
            style={isMobile ? { width: '100%' } : undefined}
          >
            Tambah Akun
          </Button>
        ) : undefined
      }
    >
      {/* Search & filter pada barisnya sendiri — menaruhnya di `extra` membuat
          judul, filter, dan tombol berdesakan dalam satu baris. */}
      {/* Garis putus-putus (bukan solid): menandai bahwa toolbar dan tabel satu
          kesatuan, bukan dua blok terpisah (docs/UI-PATTERN.md §6). */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 8,
          padding: '8px 14px',
          borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          background: token.colorFillQuaternary,
        }}
      >
        <Input
          placeholder="Cari nama, email, atau guru…"
          allowClear
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          style={{ flex: '1 1 200px', minWidth: 0 }}
        />
        <Select
          placeholder="Semua Role"
          allowClear
          style={{ minWidth: 140 }}
          value={roleFilter}
          onChange={onRoleChange}
          options={roleOptions}
        />
        <Select
          placeholder="Status Link"
          allowClear
          style={{ minWidth: 150 }}
          value={linkFilter || undefined}
          onChange={(v) => onLinkChange((v as LinkFilter) ?? '')}
          options={[
            { value: 'linked', label: 'Tertaut Guru' },
            { value: 'unlinked', label: 'Belum Tertaut' },
          ]}
        />
      </div>

      {chips ? <div style={{ padding: '10px 12px 0' }}>{chips}</div> : null}
      {bulkBar ? <div style={{ padding: '10px 12px 0' }}>{bulkBar}</div> : null}
      {notice ? <div style={{ padding: '10px 12px 0' }}>{notice}</div> : null}

      {isMobile ? (
        <div style={{ padding: '10px 12px 12px' }}>{mobileList}</div>
      ) : (
        <Table<AdminProfile>
          rowKey="id"
          columns={columns}
          dataSource={dataSource}
          loading={loading}
          rowSelection={rowSelection}
          scroll={{ x: 'max-content' }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={hasFilters ? 'Tidak ada pengguna cocok dengan filter' : 'Tidak ada pengguna'}
              />
            ),
          }}
          pagination={{ ...pagination, hideOnSinglePage: true }}
        />
      )}

      {/* Petunjuk aksi massal: tanpa ini checkbox seleksi jadi fitur yang
          tak diketahui pengguna. */}
      {!isMobile && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '6px 12px',
            borderTop: `1px solid ${token.colorBorderSecondary}`,
            background: token.colorFillQuaternary,
            fontSize: 12,
            color: token.colorTextSecondary,
          }}
        >
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>
            Menampilkan {count === 0 ? 0 : rangeStart}–{rangeEnd} dari {count} akun
          </span>
          <span>{canManage ? 'Centang baris untuk aksi massal' : 'Hanya baca'}</span>
        </div>
      )}
    </Panel>
  )
}
