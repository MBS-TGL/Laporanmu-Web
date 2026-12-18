import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Grid,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import {
  CheckCircleOutlined,
  DeleteOutlined,
  LoginOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { StatChip } from '../../../shared/components/StatChip'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { VisitModal } from '../components/VisitModal'
import { useDeleteVisit, useUpdateVisitStatus, useVisits } from '../visitHooks'
import { VISIT_STATUS_META, type Visit, type VisitStatus } from '../types'

const STATUS_OPTIONS: { value: 'all' | VisitStatus; label: string }[] = [
  { value: 'all', label: 'Semua status' },
  ...(Object.keys(VISIT_STATUS_META) as VisitStatus[]).map((key) => ({
    value: key,
    label: VISIT_STATUS_META[key].label,
  })),
]

function nextStep(status: VisitStatus): { status: VisitStatus; label: string } | null {
  if (status === 'planned') return { status: 'approved', label: 'Setujui' }
  if (status === 'approved') return { status: 'checked_in', label: 'Tandai Hadir' }
  if (status === 'checked_in') return { status: 'completed', label: 'Selesai' }
  return null
}

export function VisitTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite, canDelete } = usePermissions()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | VisitStatus>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const visitsQuery = useVisits()
  const statusMutation = useUpdateVisitStatus()
  const deleteMutation = useDeleteVisit()

  const allRows = useMemo(() => visitsQuery.data ?? [], [visitsQuery.data])

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase()
    return allRows.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false
      if (!term) return true
      return (
        row.visitor_name.toLowerCase().includes(term) ||
        (row.student?.name ?? '').toLowerCase().includes(term) ||
        (row.student?.registration_code ?? '').toLowerCase().includes(term)
      )
    })
  }, [allRows, search, statusFilter])

  const pg = useTablePagination(rows.length, { label: 'kunjungan' })

  const stats = useMemo(() => {
    return {
      total: allRows.length,
      planned: allRows.filter((row) => row.status === 'planned').length,
      checkedIn: allRows.filter((row) => row.status === 'checked_in').length,
      completed: allRows.filter((row) => row.status === 'completed').length,
    }
  }, [allRows])

  const actions = useTabActions(
    active,
    <Button type="primary" icon={<PlusOutlined />} disabled={!canWrite} onClick={() => setModalOpen(true)}>
      Catat Kunjungan
    </Button>,
  )

  const advance = (row: Visit, status: VisitStatus, label: string) => {
    statusMutation.mutate(
      { id: row.id, status },
      {
        onSuccess: () => message.success(`Kunjungan ${label.toLowerCase()}`),
        onError: (err: Error) => message.error(err.message || 'Gagal memperbarui kunjungan'),
      },
    )
  }

  const remove = (row: Visit) => {
    deleteMutation.mutate(row.id, {
      onSuccess: () => message.success('Kunjungan diarsipkan'),
      onError: (err: Error) => message.error(err.message || 'Gagal menghapus kunjungan'),
    })
  }

  const renderActions = (row: Visit) => {
    const step = nextStep(row.status)
    return (
      <Space size={4} wrap>
        {canWrite && step && (
          <Button
            size="small"
            icon={<CheckCircleOutlined />}
            loading={statusMutation.isPending}
            onClick={() => advance(row, step.status, step.label)}
          >
            {step.label}
          </Button>
        )}
        {canWrite && (row.status === 'planned' || row.status === 'approved') && (
          <Popconfirm
            title="Batalkan kunjungan ini?"
            okText="Ya, Batalkan"
            cancelText="Tidak"
            onConfirm={() => advance(row, 'cancelled', 'Dibatalkan')}
          >
            <Button size="small">Batalkan</Button>
          </Popconfirm>
        )}
        {canDelete && (
          <Popconfirm
            title="Arsipkan kunjungan ini?"
            okText="Ya, Arsipkan"
            cancelText="Batal"
            onConfirm={() => remove(row)}
          >
            <Button size="small" danger icon={<DeleteOutlined />} aria-label="Arsipkan kunjungan" />
          </Popconfirm>
        )}
      </Space>
    )
  }

  const columns: ColumnsType<Visit> = [
    {
      title: 'Santri',
      key: 'student',
      render: (_value, row) => (
        <div style={{ minWidth: 0 }}>
          <Typography.Text strong>{row.student?.name ?? '—'}</Typography.Text>
          <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
            {row.student?.classes?.name ?? 'Tanpa kelas'} · {row.student?.registration_code ?? '—'}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Pengunjung',
      key: 'visitor',
      render: (_value, row) => (
        <div>
          <div>{row.visitor_name}</div>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {row.relation}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Rencana',
      dataIndex: 'planned_at',
      key: 'planned_at',
      width: 160,
      render: (value: string) => dayjs(value).format('DD MMM YYYY HH:mm'),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (value: VisitStatus) => {
        const meta = VISIT_STATUS_META[value]
        return <Tag color={meta.color}>{meta.label}</Tag>
      },
    },
    {
      title: 'Catatan',
      dataIndex: 'note',
      key: 'note',
      render: (value: string | null) => value || '—',
    },
    {
      title: '',
      key: 'action',
      width: 250,
      align: 'right',
      render: (_value, row) => renderActions(row),
    },
  ]

  return (
    <div>
      {actions}
      <Space wrap size={[8, 8]} style={{ marginBottom: 12 }}>
        <StatChip
          icon={<TeamOutlined />}
          label="Total kunjungan"
          value={stats.total}
          color="indigo"
          loading={visitsQuery.isPending}
        />
        <StatChip
          icon={<LoginOutlined />}
          label="Rencana"
          value={stats.planned}
          color="sky"
          loading={visitsQuery.isPending}
        />
        <StatChip
          icon={<LoginOutlined />}
          label="Sedang berkunjung"
          value={stats.checkedIn}
          color="amber"
          loading={visitsQuery.isPending}
        />
        <StatChip
          icon={<CheckCircleOutlined />}
          label="Selesai"
          value={stats.completed}
          color="emerald"
          loading={visitsQuery.isPending}
        />
      </Space>

      <Space wrap size={[8, 8]} style={{ marginBottom: 14 }}>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Cari pengunjung atau santri"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            pg.reset()
          }}
          style={{ width: 260, maxWidth: '100%' }}
        />
        <Select
          value={statusFilter}
          options={STATUS_OPTIONS}
          onChange={(value) => {
            setStatusFilter(value)
            pg.reset()
          }}
          style={{ minWidth: 170 }}
          aria-label="Filter status kunjungan"
        />
        <Button
          icon={<ReloadOutlined />}
          loading={visitsQuery.isFetching}
          onClick={() => void visitsQuery.refetch()}
        >
          Muat Ulang
        </Button>
      </Space>

      {visitsQuery.isError && (
        <Alert
          type="error"
          showIcon
          message="Gagal memuat data kunjungan"
          description={
            visitsQuery.error instanceof Error
              ? visitsQuery.error.message
              : 'Pastikan migrasi 0176 sudah dijalankan.'
          }
          style={{ marginBottom: 12 }}
        />
      )}

      {isMobile ? (
        <CardList<Visit>
          items={rows}
          getKey={(row) => row.id}
          loading={visitsQuery.isPending}
          emptyText="Belum ada catatan kunjungan."
          pagination={{ page: pg.page, pageSize: pg.pageSize, onPageChange: pg.setPage }}
          renderRow={(row) => {
            const meta = VISIT_STATUS_META[row.status]
            return (
              <CardRow
                title={row.visitor_name}
                subtitle={`${row.student?.name ?? '—'} · ${row.student?.classes?.name ?? 'Tanpa kelas'}`}
                badge={<Tag color={meta.color}>{meta.label}</Tag>}
                fields={[
                  { label: 'Hubungan', value: row.relation },
                  { label: 'Rencana', value: dayjs(row.planned_at).format('DD MMM YYYY HH:mm') },
                  { label: 'Catatan', value: row.note || '—' },
                ]}
                actions={renderActions(row)}
              />
            )
          }}
        />
      ) : (
        <Card>
          <Table<Visit>
            rowKey="id"
            size="small"
            columns={columns}
            dataSource={rows}
            loading={visitsQuery.isPending}
            pagination={pg.pagination}
            scroll={{ x: 900 }}
            locale={{ emptyText: 'Belum ada catatan kunjungan.' }}
          />
        </Card>
      )}

      <VisitModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  )
}
