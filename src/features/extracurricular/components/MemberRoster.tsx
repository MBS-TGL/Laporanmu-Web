import { Alert, Button, Checkbox, Empty, Input, Popconfirm, Select, Skeleton, theme } from 'antd'
import { DeleteOutlined, SearchOutlined } from '@ant-design/icons'
import { MemberRow } from './MemberRow'
import type { ActivityMember } from '../types'

interface MemberRosterProps {
  compact: boolean
  total: number
  members: ActivityMember[]
  loading: boolean
  error: Error | null
  onRetry: () => void
  search: string
  onSearchChange: (value: string) => void
  classFilter: string | null
  onClassFilterChange: (value: string | null) => void
  classOptions: string[]
  onResetFilters: () => void
  selectedIds: string[]
  allVisibleSelected: boolean
  someVisibleSelected: boolean
  onToggleSelect: (memberId: string, checked: boolean) => void
  onToggleSelectAll: (checked: boolean) => void
  bulkRemoving: boolean
  onBulkRemove: () => void
  roleSavingId: string | null
  removingId: string | null
  onRoleChange: (memberId: string, role: string) => void
  onRemove: (memberId: string, name?: string) => void
  onOpenStudent: (studentId: string) => void
}

function RosterSkeleton() {
  const { token } = theme.useToken()
  return (
    <div style={{ borderTop: `1px solid ${token.colorBorderSecondary}` }}>
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '12px 16px',
            borderTop: row === 0 ? undefined : `1px solid ${token.colorBorderSecondary}`,
          }}
        >
          <Skeleton.Avatar active size={36} />
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Skeleton.Input
              active
              size="small"
              style={{ display: 'block', width: '46%', minWidth: 150 }}
            />
            <Skeleton.Input
              active
              size="small"
              style={{ display: 'block', width: '32%', minWidth: 110 }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

export function MemberRoster({
  compact,
  total,
  members,
  loading,
  error,
  onRetry,
  search,
  onSearchChange,
  classFilter,
  onClassFilterChange,
  classOptions,
  onResetFilters,
  selectedIds,
  allVisibleSelected,
  someVisibleSelected,
  onToggleSelect,
  onToggleSelectAll,
  bulkRemoving,
  onBulkRemove,
  roleSavingId,
  removingId,
  onRoleChange,
  onRemove,
  onOpenStudent,
}: MemberRosterProps) {
  const { token } = theme.useToken()
  const selectedSet = new Set(selectedIds)
  const selectedCount = selectedIds.length
  const hasFilter = Boolean(search.trim() || classFilter)

  return (
    <section
      aria-label="Daftar anggota"
      style={{
        borderRadius: 14,
        border: `1px solid ${token.colorBorderSecondary}`,
        background: token.colorBgContainer,
        overflow: 'hidden',
      }}
    >
      <div style={{ padding: '14px 16px 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: token.colorText }}>
            Daftar Anggota
          </span>
          {!loading && !error && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '1px 9px',
                borderRadius: 999,
                background: token.colorFillSecondary,
                color: token.colorTextSecondary,
                fontSize: 12,
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {total} anggota
            </span>
          )}
        </div>

        {!loading && !error && total > 0 && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
              marginTop: 12,
            }}
          >
            <Input
              allowClear
              prefix={<SearchOutlined style={{ color: token.colorTextQuaternary }} />}
              placeholder={compact ? 'Cari nama atau kode' : 'Cari nama atau kode registrasi santri'}
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Cari anggota"
              style={{ flex: '1 1 220px', minWidth: 0 }}
            />
            <Select
              allowClear
              aria-label="Filter kelas"
              placeholder="Semua kelas"
              value={classFilter}
              onChange={(v) => onClassFilterChange(v ?? null)}
              options={classOptions.map((c) => ({ value: c, label: c }))}
              style={{ flex: compact ? '1 1 100%' : '0 0 180px' }}
              popupMatchSelectWidth={false}
            />
          </div>
        )}
      </div>

      {loading ? (
        <RosterSkeleton />
      ) : error ? (
        <div style={{ padding: 16, borderTop: `1px solid ${token.colorBorderSecondary}` }}>
          <Alert
            type="error"
            showIcon
            message="Gagal memuat daftar anggota"
            description={error.message}
            action={
              <Button size="small" onClick={onRetry}>
                Coba lagi
              </Button>
            }
          />
        </div>
      ) : total === 0 ? (
        <div style={{ padding: '28px 16px', borderTop: `1px solid ${token.colorBorderSecondary}` }}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Belum ada anggota. Tambahkan santri lewat panel Tambah Anggota di atas."
          />
        </div>
      ) : (
        <>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 16px',
              borderTop: `1px solid ${token.colorBorderSecondary}`,
              background: token.colorFillAlter,
            }}
          >
            <Checkbox
              checked={allVisibleSelected}
              indeterminate={!allVisibleSelected && someVisibleSelected}
              disabled={members.length === 0}
              onChange={(e) => onToggleSelectAll(e.target.checked)}
              aria-label="Pilih semua anggota yang terlihat"
            />
            <span style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
              {selectedCount > 0
                ? `${selectedCount} dari ${members.length} dipilih`
                : members.length === 0
                  ? 'Tidak ada anggota yang cocok'
                  : 'Pilih semua'}
            </span>
            <span style={{ flex: 1 }} />
            {selectedCount > 0 && (
              <Popconfirm
                title={`Keluarkan ${selectedCount} anggota terpilih dari kegiatan?`}
                okText="Keluarkan"
                cancelText="Batal"
                onConfirm={onBulkRemove}
              >
                <Button
                  danger
                  size="small"
                  icon={<DeleteOutlined />}
                  loading={bulkRemoving}
                >
                  Keluarkan
                </Button>
              </Popconfirm>
            )}
          </div>

          {members.length === 0 ? (
            <div style={{ padding: '28px 16px', borderTop: `1px solid ${token.colorBorderSecondary}` }}>
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Tidak ada anggota yang cocok dengan pencarian atau filter kelas"
              >
                {hasFilter && <Button onClick={onResetFilters}>Hapus filter</Button>}
              </Empty>
            </div>
          ) : (
            members.map((m) => (
              <MemberRow
                key={m.id}
                member={m}
                checked={selectedSet.has(m.id)}
                compact={compact}
                roleSaving={roleSavingId === m.id}
                removing={removingId === m.id}
                onToggle={(checked) => onToggleSelect(m.id, checked)}
                onRoleChange={(role) => onRoleChange(m.id, role)}
                onRemove={() => onRemove(m.id, m.students?.name)}
                onOpenStudent={() => m.students && onOpenStudent(m.students.id)}
              />
            ))
          )}
        </>
      )}
    </section>
  )
}
