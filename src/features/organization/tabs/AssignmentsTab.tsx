import { useMemo } from 'react'
import {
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
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons'
import { StatChip } from '../../../shared/components/StatChip'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { useSearchField, useUrlView } from '../../../shared/view/useUrlView'
import { ASSIGNMENTS_CODEC, ASSIGNMENTS_VIEW_PARAMS } from '../assignmentsView'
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
}

/** Tabel penugasan — presentasional saja; mutasi & modal dimiliki shell halaman. */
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
}: AssignmentsTabProps) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  // Filter hidup di URL (docs/UI-PATTERN.md §11); kunci `tugas_*` agar tidak
  // bentrok dengan tab Organisasi lain.
  const { view, setView } = useUrlView(ASSIGNMENTS_CODEC, {
    ownedParams: ASSIGNMENTS_VIEW_PARAMS,
    persistKey: 'organization-assignments-view',
  })
  const { search, setSearch } = useSearchField(view.search, setView)
  const positionFilter = view.positionId || undefined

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
          return <span style={{ color: token.colorTextTertiary }}>—</span>
        }
        return `${row.started_at ? formatDate(row.started_at) : '—'} s.d. ${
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
      render: (v: string | null) => v || '—',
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
          <span style={{ color: token.colorTextQuaternary }}>—</span>
        ),
    },
  ]

  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang">
        <Button icon={<ReloadOutlined spin={loading} />} onClick={onRetry} />
      </Tooltip>
      {canWrite && (
        <Button type="primary" icon={<PlusOutlined />} onClick={onCreate}>
          Tetapkan Jabatan
        </Button>
      )}
    </Space>,
  )

  return (
    <div>
      {tabActions}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <StatChip
          icon={<EditOutlined />}
          label="Total Penugasan"
          value={assignments.length}
          color="indigo"
          loading={loading}
        />
        <StatChip
          icon={<PlusOutlined />}
          label="Pemegang Utama"
          value={primaryCount}
          color="emerald"
          loading={loading}
        />
      </div>

      <Card>
        <div style={{ display: 'flex', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
          <Input
            placeholder="Cari nama, jabatan, atau nomor SK"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ maxWidth: 320 }}
          />
          <Select
            placeholder="Semua jabatan"
            allowClear
            style={{ width: 240 }}
            value={positionFilter}
            onChange={(v) => setView({ positionId: v ?? '' })}
            options={positions.map((p) => ({ value: p.id, label: p.label }))}
          />
        </div>

        {error ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Penugasan gagal dimuat">
            <Button icon={<ReloadOutlined />} onClick={onRetry}>
              Coba lagi
            </Button>
          </Empty>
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
                    value: `${row.started_at ? formatDate(row.started_at) : '—'} s.d. ${
                      row.ended_at ? formatDate(row.ended_at) : 'sekarang'
                    }`,
                  },
                  { label: 'SK', value: row.decree_no || '—' },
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
            columns={columns}
            dataSource={rows}
            loading={loading}
            scroll={{ x: 'max-content' }}
            pagination={rows.length > 20 ? { showTotal: (t) => `Total ${t} penugasan` } : false}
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
    </div>
  )
}
function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}
