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
  Tooltip,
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
  UndoOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { StatChip } from '../../../shared/components/StatChip'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { PickupModal } from '../components/PickupModal'
import {
  useCancelPickup,
  useDeletePickup,
  usePickups,
  useReturnPickup,
  useValidatePickup,
} from '../visitHooks'
import { canValidatePickup } from '../visitRules'
import { PICKUP_STATUS_META, type Pickup, type PickupStatus } from '../types'

const STATUS_OPTIONS: { value: 'all' | PickupStatus; label: string }[] = [
  { value: 'all', label: 'Semua status' },
  ...(Object.keys(PICKUP_STATUS_META) as PickupStatus[]).map((key) => ({
    value: key,
    label: PICKUP_STATUS_META[key].label,
  })),
]

export function PickupTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite, canDelete } = usePermissions()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | PickupStatus>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const pickupsQuery = usePickups()
  const validateMutation = useValidatePickup()
  const returnMutation = useReturnPickup()
  const cancelMutation = useCancelPickup()
  const deleteMutation = useDeletePickup()

  const allRows = useMemo(() => pickupsQuery.data ?? [], [pickupsQuery.data])

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase()
    return allRows.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false
      if (!term) return true
      return (
        row.picker_name.toLowerCase().includes(term) ||
        (row.student?.name ?? '').toLowerCase().includes(term) ||
        (row.student?.registration_code ?? '').toLowerCase().includes(term)
      )
    })
  }, [allRows, search, statusFilter])

  const pg = useTablePagination(rows.length, { label: 'penjemputan' })

  const stats = useMemo(
    () => ({
      total: allRows.length,
      pending: allRows.filter((row) => row.status === 'pending').length,
      validated: allRows.filter((row) => row.status === 'validated').length,
      returned: allRows.filter((row) => row.status === 'returned').length,
    }),
    [allRows],
  )

  const actions = useTabActions(
    active,
    <Button type="primary" icon={<PlusOutlined />} disabled={!canWrite} onClick={() => setModalOpen(true)}>
      Catat Penjemputan
    </Button>,
  )

  const renderActions = (row: Pickup) => {
    const validated = canValidatePickup(row)
    const missingPicker = row.status === 'pending' && !validated
    return (
      <Space size={4} wrap>
        {canWrite && row.status === 'pending' && (
          <Tooltip
            title={
              missingPicker
                ? 'Lengkapi nama, hubungan, dan nomor identitas penjemput sebelum validasi'
                : undefined
            }
          >
            <span>
              <Button
                size="small"
                type="primary"
                icon={<CheckCircleOutlined />}
                disabled={!validated}
                loading={validateMutation.isPending}
                onClick={() =>
                  validateMutation.mutate(row.id, {
                    onSuccess: () => message.success('Penjemputan tervalidasi'),
                    onError: (err: Error) => message.error(err.message || 'Gagal memvalidasi'),
                  })
                }
              >
                Validasi
              </Button>
            </span>
          </Tooltip>
        )}
        {canWrite && row.status === 'validated' && (
          <Button
            size="small"
            icon={<UndoOutlined />}
            loading={returnMutation.isPending}
            onClick={() =>
              returnMutation.mutate(row.id, {
                onSuccess: () => message.success('Santri tercatat kembali dari penjemputan'),
                onError: (err: Error) => message.error(err.message || 'Gagal mencatat kembali'),
              })
            }
          >
            Tandai Kembali
          </Button>
        )}
        {canWrite && (row.status === 'pending' || row.status === 'validated') && (
          <Popconfirm
            title="Batalkan penjemputan ini?"
            okText="Ya, Batalkan"
            cancelText="Tidak"
            onConfirm={() =>
              cancelMutation.mutate(row.id, {
                onSuccess: () => message.success('Penjemputan dibatalkan'),
                onError: (err: Error) => message.error(err.message || 'Gagal membatalkan'),
              })
            }
          >
            <Button size="small">Batalkan</Button>
          </Popconfirm>
        )}
        {canDelete && (
          <Popconfirm
            title="Arsipkan penjemputan ini?"
            okText="Ya, Arsipkan"
            cancelText="Batal"
            onConfirm={() =>
              deleteMutation.mutate(row.id, {
                onSuccess: () => message.success('Penjemputan diarsipkan'),
                onError: (err: Error) => message.error(err.message || 'Gagal menghapus'),
              })
            }
          >
            <Button size="small" danger icon={<DeleteOutlined />} aria-label="Arsipkan penjemputan" />
          </Popconfirm>
        )}
      </Space>
    )
  }

  const columns: ColumnsType<Pickup> = [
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
      title: 'Penjemput',
      key: 'picker',
      render: (_value, row) => (
        <div>
          <div>{row.picker_name || '—'}</div>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {row.picker_relation || 'Tanpa hubungan'} · {row.picker_id_number || 'Tanpa identitas'}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Izin Terkait',
      key: 'permit',
      render: (_value, row) =>
        row.permit ? (
          <div>
            <div>{row.permit.destination}</div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {row.permit.leave_date}
            </Typography.Text>
          </div>
        ) : (
          <Typography.Text type="secondary">Tanpa izin</Typography.Text>
        ),
    },
    {
      title: 'Keluar',
      dataIndex: 'out_at',
      key: 'out_at',
      width: 150,
      render: (value: string) => dayjs(value).format('DD MMM YYYY HH:mm'),
    },
    {
      title: 'Kembali',
      dataIndex: 'back_at',
      key: 'back_at',
      width: 150,
      render: (value: string | null) =>
        value ? dayjs(value).format('DD MMM YYYY HH:mm') : '—',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 150,
      render: (value: PickupStatus) => {
        const meta = PICKUP_STATUS_META[value]
        return <Tag color={meta.color}>{meta.label}</Tag>
      },
    },
    {
      title: '',
      key: 'action',
      width: 230,
      align: 'right',
      render: (_value, row) => renderActions(row),
    },
  ]

  return (
    <div>
      {actions}
      <Space wrap size={[8, 8]} style={{ marginBottom: 12 }}>
        <StatChip
          icon={<LoginOutlined />}
          label="Total penjemputan"
          value={stats.total}
          color="indigo"
          loading={pickupsQuery.isPending}
        />
        <StatChip
          icon={<LoginOutlined />}
          label="Menunggu validasi"
          value={stats.pending}
          color="amber"
          loading={pickupsQuery.isPending}
        />
        <StatChip
          icon={<CheckCircleOutlined />}
          label="Tervalidasi"
          value={stats.validated}
          color="sky"
          loading={pickupsQuery.isPending}
        />
        <StatChip
          icon={<UndoOutlined />}
          label="Kembali"
          value={stats.returned}
          color="emerald"
          loading={pickupsQuery.isPending}
        />
      </Space>

      <Space wrap size={[8, 8]} style={{ marginBottom: 14 }}>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Cari penjemput atau santri"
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
          style={{ minWidth: 180 }}
          aria-label="Filter status penjemputan"
        />
        <Button
          icon={<ReloadOutlined />}
          loading={pickupsQuery.isFetching}
          onClick={() => void pickupsQuery.refetch()}
        >
          Muat Ulang
        </Button>
      </Space>

      {pickupsQuery.isError && (
        <Alert
          type="error"
          showIcon
          message="Gagal memuat data penjemputan"
          description={
            pickupsQuery.error instanceof Error
              ? pickupsQuery.error.message
              : 'Pastikan migrasi 0176 sudah dijalankan.'
          }
          style={{ marginBottom: 12 }}
        />
      )}

      {isMobile ? (
        <CardList<Pickup>
          items={rows}
          getKey={(row) => row.id}
          loading={pickupsQuery.isPending}
          emptyText="Belum ada catatan penjemputan."
          pagination={{ page: pg.page, pageSize: pg.pageSize, onPageChange: pg.setPage }}
          renderRow={(row) => {
            const meta = PICKUP_STATUS_META[row.status]
            return (
              <CardRow
                title={row.picker_name || 'Penjemput tanpa nama'}
                subtitle={`${row.student?.name ?? '—'} · ${row.student?.classes?.name ?? 'Tanpa kelas'}`}
                badge={<Tag color={meta.color}>{meta.label}</Tag>}
                fields={[
                  { label: 'Hubungan', value: row.picker_relation || '—' },
                  { label: 'Identitas', value: row.picker_id_number || '—' },
                  {
                    label: 'Izin',
                    value: row.permit ? `${row.permit.destination} (${row.permit.leave_date})` : 'Tanpa izin',
                  },
                  { label: 'Keluar', value: dayjs(row.out_at).format('DD MMM YYYY HH:mm') },
                  {
                    label: 'Kembali',
                    value: row.back_at ? dayjs(row.back_at).format('DD MMM YYYY HH:mm') : '—',
                  },
                ]}
                actions={renderActions(row)}
              />
            )
          }}
        />
      ) : (
        <Card>
          <Table<Pickup>
            rowKey="id"
            size="small"
            columns={columns}
            dataSource={rows}
            loading={pickupsQuery.isPending}
            pagination={pg.pagination}
            scroll={{ x: 1050 }}
            locale={{ emptyText: 'Belum ada catatan penjemputan.' }}
          />
        </Card>
      )}

      <PickupModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  )
}
