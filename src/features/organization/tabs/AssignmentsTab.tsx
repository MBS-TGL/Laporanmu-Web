import { useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Button,
  Card,
  Empty,
  Grid,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  theme,
  type TableColumnsType,
} from 'antd'
import {
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons'
import { StatChip } from '../../../shared/components/StatChip'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { TabBar } from '../../../shared/components/TabBar'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useSearchField, useUrlView } from '../../../shared/view/useUrlView'
import { ASSIGNMENTS_CODEC, ASSIGNMENTS_VIEW_PARAMS } from '../assignmentsView'
import { ASSIGNMENT_VIEW_KEYS, type AssignmentView } from '../organizationView'
import { EmployeeRangkapView } from '../components/EmployeeRangkapView'
import { HistoryAssignmentsView } from '../components/HistoryAssignmentsView'
import type { PositionAssignment, StaffPosition } from '../types'

interface AssignmentsTabProps {
  active: boolean
  assignments: PositionAssignment[]
  positions: StaffPosition[]
  loading: boolean
  error: unknown
  canWrite: boolean
  canDelete: boolean
  onRetry: () => void
  onCreate: () => void
  onEdit: (row: PositionAssignment) => void
  onDelete: (row: PositionAssignment) => void
  subView: AssignmentView
  onSubViewChange: (view: AssignmentView) => void
  onManageEmployee: (employeeName: string) => void
  historyRows: PositionAssignment[]
  historyLoading: boolean
  historyError: unknown
  onRetryHistory: () => void
  previousYearLabel?: string
  currentYearLabel?: string
  copyPending: boolean
  onCopyFromPrevious: () => void
}

/** Tabel penugasan: presentasional saja; mutasi & modal dimiliki shell halaman. */
export function AssignmentsTab({
  active,
  assignments,
  positions,
  loading,
  error,
  canWrite,
  canDelete,
  onRetry,
  onCreate,
  onEdit,
  onDelete,
  subView,
  onSubViewChange,
  onManageEmployee,
  historyRows,
  historyLoading,
  historyError,
  onRetryHistory,
  previousYearLabel,
  currentYearLabel,
  copyPending,
  onCopyFromPrevious,
}: AssignmentsTabProps) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { view, setView } = useUrlView(ASSIGNMENTS_CODEC, {
    ownedParams: ASSIGNMENTS_VIEW_PARAMS,
    persistKey: 'organization-assignments-view',
  })
  const { search, setSearch } = useSearchField(view.search, setView)
  const positionFilter = view.positionId || undefined

  const [visited, setVisited] = useState<string[]>([subView])
  if (!visited.includes(subView)) setVisited([...visited, subView])

  const rows = useMemo(() => {
    const q = view.search.trim().toLowerCase()
    return assignments.filter((row) => {
      if (positionFilter && row.position_id !== positionFilter) return false
      if (!q) return true
      return `${row.employees?.name ?? ''} ${row.staff_positions?.label ?? ''} ${row.decree_no ?? ''}`
        .toLowerCase()
        .includes(q)
    })
  }, [assignments, view.search, positionFilter])

  const primaryCount = assignments.filter((row) => row.is_primary).length
  const activePg = useTablePagination(rows.length, {
    label: 'penugasan',
    hideOnSinglePage: true,
  })
  const resetActivePage = activePg.reset
  useEffect(() => {
    resetActivePage()
  }, [view.search, positionFilter, resetActivePage])

  const columns: TableColumnsType<PositionAssignment> = [
    {
      title: 'Jabatan',
      key: 'position',
      width: 250,
      render: (_, row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 600 }}>{row.staff_positions?.label ?? '-'}</span>
          {row.is_primary && (
            <Tag color="blue" style={{ marginInlineEnd: 0, borderRadius: 6 }}>
              Utama
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Pemegang',
      key: 'teacher',
      render: (_, row) => row.employees?.name ?? '-',
    },
    {
      title: 'Tahun Ajaran',
      key: 'year',
      width: 140,
      render: (_, row) => row.academic_years?.name ?? '-',
    },
    {
      title: 'Masa Tugas',
      key: 'period',
      width: 220,
      responsive: ['lg'],
      render: (_, row) => {
        if (!row.started_at && !row.ended_at) {
          return <span style={{ color: token.colorTextTertiary }}>-</span>
        }
        return `${row.started_at ? formatDate(row.started_at) : '-'} s.d. ${
          row.ended_at ? formatDate(row.ended_at) : 'sekarang'
        }`
      },
    },
    {
      title: 'Nomor SK',
      dataIndex: 'decree_no',
      key: 'decree_no',
      width: 160,
      responsive: ['xl'],
      render: (v: string | null) => v || '-',
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 100,
      align: 'right',
      render: (_, row) =>
        canWrite || canDelete ? (
          <Space size={0}>
            {canWrite && (
              <Tooltip title="Ubah">
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  aria-label={`Ubah penugasan ${row.employees?.name ?? ''}`}
                  onClick={() => onEdit(row)}
                />
              </Tooltip>
            )}
            {canDelete && (
              <Popconfirm
                title="Hapus penugasan ini?"
                description="Data ditandai terhapus, bukan dihapus permanen."
                okText="Ya, Hapus"
                okButtonProps={{ danger: true }}
                cancelText="Batal"
                onConfirm={() => onDelete(row)}
              >
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label={`Hapus penugasan ${row.employees?.name ?? ''}`}
                />
              </Popconfirm>
            )}
          </Space>
        ) : (
          <span style={{ color: token.colorTextQuaternary }}>-</span>
        ),
    },
  ]

  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang">
        <Button
          aria-label="Muat ulang data penugasan"
          icon={<ReloadOutlined spin={loading} />}
          onClick={onRetry}
        />
      </Tooltip>
      {canWrite &&
        (previousYearLabel ? (
          <Popconfirm
            title={`Salin penugasan dari ${previousYearLabel}?`}
            description={`Penugasan disalin ke ${
              currentYearLabel ?? 'periode ini'
            }. Penugasan yang sudah ada dan bentrok pemegang utama dilewati.`}
            okText="Ya, Salin"
            okButtonProps={{ loading: copyPending }}
            cancelText="Batal"
            onConfirm={onCopyFromPrevious}
          >
            <Button icon={<CopyOutlined />}>Salin Semester Lalu</Button>
          </Popconfirm>
        ) : (
          <Tooltip title="Belum ada periode sebelumnya untuk disalin">
            <span style={{ display: 'inline-flex' }}>
              <Button icon={<CopyOutlined />} disabled>
                Salin Semester Lalu
              </Button>
            </span>
          </Tooltip>
        ))}
      {canWrite && (
        <Button type="primary" icon={<PlusOutlined />} onClick={onCreate}>
          Tetapkan Jabatan
        </Button>
      )}
    </Space>,
  )

  const subItems = [
    { key: 'active', label: 'Penugasan Aktif', count: assignments.length },
    { key: 'employee', label: 'Per Pegawai (Rangkap)' },
    { key: 'history', label: 'Riwayat Lintas Tahun' },
  ]

  const activeError = Boolean(error)
  const mountedViews = ASSIGNMENT_VIEW_KEYS.filter(
    (key) => key === subView || visited.includes(key),
  )

  const renderActive = () => (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <StatChip
          icon={<EditOutlined />}
          label="Total Penugasan"
          value={assignments.length}
          color="indigo"
          loading={loading}
          error={activeError}
        />
        <StatChip
          icon={<PlusOutlined />}
          label="Pemegang Utama"
          value={primaryCount}
          color="emerald"
          loading={loading}
          error={activeError}
        />
      </div>

      <Card>
        <div
          style={{
            display: 'flex',
            gap: 12,
            marginBottom: 14,
            paddingBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
            flexWrap: 'wrap',
          }}
        >
          <Input
            placeholder="Cari nama, jabatan, atau nomor SK"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Cari penugasan aktif"
            style={{ maxWidth: 320 }}
          />
          <Select
            placeholder="Semua jabatan"
            allowClear
            style={{ width: 240 }}
            value={positionFilter}
            onChange={(v) => setView({ positionId: v ?? '' })}
            options={positions.map((p) => ({ value: p.id, label: p.label }))}
            aria-label="Filter jabatan"
          />
        </div>

        {error ? (
          <Alert
            type="error"
            showIcon
            message="Penugasan gagal dimuat"
            description={(error as Error)?.message}
            action={
              <Button icon={<ReloadOutlined />} onClick={onRetry}>
                Coba lagi
              </Button>
            }
            style={{ borderRadius: 10 }}
          />
        ) : isMobile ? (
          <CardList<PositionAssignment>
            items={rows}
            getKey={(row) => row.id}
            loading={loading}
            emptyText={
              assignments.length > 0
                ? 'Tidak ada penugasan yang cocok dengan filter'
                : 'Belum ada penugasan pada tahun ajaran ini'
            }
            pagination={{
              page: activePg.page,
              pageSize: activePg.pageSize,
              onPageChange: activePg.setPage,
            }}
            renderRow={(row) => (
              <CardRow
                title={row.staff_positions?.label ?? '-'}
                subtitle={row.employees?.name ?? '-'}
                badge={
                  row.is_primary ? (
                    <Tag color="blue" style={{ borderRadius: 6 }}>
                      Utama
                    </Tag>
                  ) : undefined
                }
                fields={[
                  { label: 'Tahun', value: row.academic_years?.name ?? '-' },
                  {
                    label: 'Masa tugas',
                    value: `${row.started_at ? formatDate(row.started_at) : '-'} s.d. ${
                      row.ended_at ? formatDate(row.ended_at) : 'sekarang'
                    }`,
                  },
                  { label: 'SK', value: row.decree_no || '-' },
                ]}
                actions={
                  (canWrite || canDelete) && (
                    <>
                      {canWrite && (
                        <Button
                          type="text"
                          icon={<EditOutlined />}
                          aria-label={`Ubah penugasan ${row.employees?.name ?? ''}`}
                          onClick={() => onEdit(row)}
                          style={{ minWidth: 44, height: 44 }}
                        />
                      )}
                      {canDelete && (
                        <Popconfirm
                          title="Hapus penugasan ini?"
                          description="Data ditandai terhapus, bukan dihapus permanen."
                          okText="Ya, Hapus"
                          okButtonProps={{ danger: true }}
                          cancelText="Batal"
                          onConfirm={() => onDelete(row)}
                        >
                          <Button
                            type="text"
                            danger
                            icon={<DeleteOutlined />}
                            aria-label={`Hapus penugasan ${row.employees?.name ?? ''}`}
                            style={{ minWidth: 44, height: 44 }}
                          />
                        </Popconfirm>
                      )}
                    </>
                  )
                }
              />
            )}
          />
        ) : (
          <Table<PositionAssignment>
            rowKey="id"
            size="middle"
            tableLayout="fixed"
            columns={columns}
            dataSource={rows}
            loading={loading}
            pagination={activePg.pagination}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    assignments.length > 0
                      ? 'Tidak ada penugasan yang cocok dengan filter'
                      : 'Belum ada penugasan pada tahun ajaran ini'
                  }
                />
              ),
            }}
          />
        )}
      </Card>
    </>
  )

  return (
    <div>
      {tabActions}
      <TabBar
        variant="pill"
        idPrefix="org-assign"
        label="Tampilan penugasan jabatan"
        items={subItems.map((item) => ({
          ...item,
          panelId: `org-assign-panel-${item.key}`,
        }))}
        value={subView}
        onChange={(key) => onSubViewChange(key as AssignmentView)}
      />

      {mountedViews.map((key) => {
        const hidden = key !== subView
        return (
          <div
            key={key}
            role="tabpanel"
            id={`org-assign-panel-${key}`}
            aria-labelledby={`org-assign-tab-${key}`}
            hidden={hidden}
            tabIndex={0}
          >
            {key === 'active' ? (
              renderActive()
            ) : key === 'employee' ? (
              <Card>
                <EmployeeRangkapView
                  assignments={assignments}
                  loading={loading}
                  error={error}
                  onRetry={onRetry}
                  onManage={onManageEmployee}
                />
              </Card>
            ) : (
              <Card>
                <HistoryAssignmentsView
                  rows={historyRows}
                  loading={historyLoading}
                  error={historyError}
                  onRetry={onRetryHistory}
                />
              </Card>
            )}
          </div>
        )
      })}
    </div>
  )
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}
