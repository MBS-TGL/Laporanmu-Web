import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  DatePicker,
  Empty,
  Form,
  Grid,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  theme,
  type TableColumnsType,
} from 'antd'
import { CheckOutlined, CloseOutlined, DeleteOutlined, DownloadOutlined, PlusOutlined, PrinterOutlined, ToolOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { downloadCsvRows } from '../../../shared/import/readFile'
import { printTable } from '../../../shared/utils/printTable'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList } from '../../../shared/components/CardList'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useEmployeesBrief } from '../../employees/hooks'
import {
  useAssetMaintenance,
  useCreateMaintenance,
  useDeleteMaintenance,
  useItems,
  useSetMaintenanceStatus,
} from '../hooks'
import {
  MAINTENANCE_STATUS_LABEL,
  type AssetMaintenance,
  type MaintenanceStatus,
} from '../types'

const STATUS_COLOR: Record<MaintenanceStatus, string> = {
  scheduled: 'gold',
  done: 'green',
  skipped: 'default',
}

const rupiah = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value)

interface FormState {
  item_id: string
  title: string
  scheduled_at: Dayjs
  assignee_id?: string
  cost?: number
  note?: string
}

/** Perawatan preventif aset: jadwal servis, petugas, dan biaya. */
export function MaintenanceTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite, canDelete } = usePermissions()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const query = useAssetMaintenance()
  const itemsQuery = useItems()
  const employeesQuery = useEmployeesBrief()
  const createMutation = useCreateMaintenance()
  const statusMutation = useSetMaintenanceStatus()
  const deleteMutation = useDeleteMaintenance()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<MaintenanceStatus | undefined>()
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm<FormState>()

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) => {
      if (statusFilter && row.status !== statusFilter) return false
      return !q ? true : `${row.title} ${row.items?.name ?? ''}`.toLowerCase().includes(q)
    })
  }, [query.data, search, statusFilter])

  const exportRows = () => {
    downloadCsvRows(
      `perawatan-${dayjs().format('YYYYMMDD')}.csv`,
      ['Barang', 'Pekerjaan', 'Jadwal', 'Petugas', 'Biaya', 'Status'],
      rows.map((row) => [
        row.items?.name ?? '',
        row.title,
        dayjs(row.scheduled_at).format('YYYY-MM-DD'),
        row.assignee?.name ?? '',
        Number(row.cost),
        MAINTENANCE_STATUS_LABEL[row.status],
      ]),
    )
  }

  const printRows = () => {
    try {
      printTable(
        'Rekap Perawatan Aset',
        `${rows.length} jadwal`,
        [
          { label: 'Barang' },
          { label: 'Pekerjaan' },
          { label: 'Jadwal' },
          { label: 'Petugas' },
          { label: 'Biaya', align: 'right' },
          { label: 'Status' },
        ],
        rows.map((row) => [
          row.items?.name ?? '',
          row.title,
          dayjs(row.scheduled_at).format('DD/MM/YYYY'),
          row.assignee?.name ?? '',
          rupiah(Number(row.cost)),
          MAINTENANCE_STATUS_LABEL[row.status],
        ]),
      )
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal mencetak')
    }
  }

  const itemOptions = useMemo(
    () => (itemsQuery.data ?? []).map((item) => ({ value: item.id, label: item.name })),
    [itemsQuery.data],
  )
  const employeeOptions = useMemo(
    () => (employeesQuery.data ?? []).map((item) => ({ value: item.id, label: item.name })),
    [employeesQuery.data],
  )

  const submit = async () => {
    const values = await form.validateFields()
    createMutation.mutate(
      {
        item_id: values.item_id,
        title: values.title,
        scheduled_at: values.scheduled_at.format('YYYY-MM-DD'),
        assignee_id: values.assignee_id,
        cost: values.cost,
        note: values.note,
      },
      {
        onSuccess: () => {
          message.success('Jadwal perawatan dibuat')
          setOpen(false)
          form.resetFields()
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menyimpan jadwal'),
      },
    )
  }

  const changeStatus = (id: string, status: MaintenanceStatus) => {
    statusMutation.mutate(
      { id, status },
      {
        onSuccess: () => message.success(`Status: ${MAINTENANCE_STATUS_LABEL[status]}`),
        onError: (err: Error) => message.error(err.message || 'Gagal mengubah status'),
      },
    )
  }

  const actions = (row: AssetMaintenance) => (
    <Space size={0}>
      {canWrite && row.status === 'scheduled' && (
        <>
          <Tooltip title="Tandai selesai">
            <Button
              type="text"
              icon={<CheckOutlined style={{ color: token.colorSuccess }} />}
              onClick={() => changeStatus(row.id, 'done')}
            />
          </Tooltip>
          <Tooltip title="Lewati">
            <Button
              type="text"
              icon={<CloseOutlined />}
              onClick={() => changeStatus(row.id, 'skipped')}
            />
          </Tooltip>
        </>
      )}
      {canDelete && (
        <Popconfirm
          title="Hapus jadwal ini?"
          onConfirm={() =>
            deleteMutation.mutate(row.id, {
              onSuccess: () => message.success('Dihapus'),
              onError: (err: Error) => message.error(err.message || 'Gagal menghapus jadwal'),
            })
          }
          okText="Hapus"
          cancelText="Batal"
        >
          <Tooltip title="Hapus">
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Tooltip>
        </Popconfirm>
      )}
    </Space>
  )

  const columns: TableColumnsType<AssetMaintenance> = [
    { title: 'Barang', key: 'item', render: (_, row) => row.items?.name ?? '—' },
    { title: 'Pekerjaan', dataIndex: 'title', key: 'title' },
    {
      title: 'Jadwal',
      dataIndex: 'scheduled_at',
      key: 'scheduled_at',
      width: 120,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
    },
    {
      title: 'Petugas',
      key: 'assignee',
      width: 150,
      responsive: ['lg'],
      render: (_, row) => row.assignee?.name ?? '—',
    },
    {
      title: 'Biaya',
      dataIndex: 'cost',
      key: 'cost',
      width: 130,
      align: 'right',
      responsive: ['lg'],
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{rupiah(v)}</span>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (v: MaintenanceStatus) => <Tag color={STATUS_COLOR[v]}>{MAINTENANCE_STATUS_LABEL[v]}</Tag>,
    },
    { title: 'Aksi', key: 'actions', width: 120, render: (_, row) => actions(row) },
  ]

  return (
    <Card styles={{ body: { padding: 16 } }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <Input
          allowClear
          placeholder="Cari barang atau pekerjaan…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          style={{ flex: '1 1 220px', minWidth: 180 }}
        />
        <Select
          allowClear
          placeholder="Semua status"
          style={{ minWidth: 150 }}
          value={statusFilter}
          onChange={(value) => setStatusFilter(value ?? undefined)}
          options={(Object.keys(MAINTENANCE_STATUS_LABEL) as MaintenanceStatus[]).map((key) => ({
            value: key,
            label: MAINTENANCE_STATUS_LABEL[key],
          }))}
        />
        <Button icon={<DownloadOutlined />} onClick={exportRows} disabled={rows.length === 0}>
          Ekspor
        </Button>
        <Button icon={<PrinterOutlined />} onClick={printRows} disabled={rows.length === 0}>
          Cetak
        </Button>
        {canWrite && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            Jadwalkan
          </Button>
        )}
      </div>

      {isMobile ? (
        <CardList
          flush
          items={rows}
          loading={query.isPending}
          getKey={(row) => row.id}
          pagination={{ pageSize: 8 }}
          emptyText={<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada jadwal perawatan" />}
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 6, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.items?.name ?? '—'}</span>
                <Tag color={STATUS_COLOR[row.status]} style={{ marginInlineEnd: 0 }}>
                  {MAINTENANCE_STATUS_LABEL[row.status]}
                </Tag>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {row.title} · {dayjs(row.scheduled_at).format('DD/MM/YYYY')}
                {row.assignee?.name ? ` · ${row.assignee.name}` : ''}
              </div>
              {actions(row)}
            </div>
          )}
        />
      ) : (
        <Table<AssetMaintenance>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={rows}
          loading={query.isPending}
          scroll={{ x: true }}
          pagination={{ pageSize: 15, showSizeChanger: false }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada jadwal perawatan" /> }}
        />
      )}

      <AppModal
        title="Jadwalkan Perawatan"
        icon={<ToolOutlined />}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" initialValues={{ scheduled_at: dayjs(), cost: 0 }}>
          <Form.Item name="item_id" label="Barang" rules={[{ required: true, message: 'Pilih barang' }]}>
            <Select showSearch optionFilterProp="label" options={itemOptions} loading={itemsQuery.isPending} />
          </Form.Item>
          <Form.Item name="title" label="Pekerjaan" rules={[{ required: true, message: 'Isi pekerjaan' }]}>
            <Input maxLength={160} />
          </Form.Item>
          <Form.Item name="scheduled_at" label="Jadwal" rules={[{ required: true }]}>
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="assignee_id" label="Petugas">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              options={employeeOptions}
              loading={employeesQuery.isPending}
            />
          </Form.Item>
          <Form.Item name="cost" label="Biaya">
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="note" label="Catatan">
            <Input.TextArea rows={2} maxLength={300} />
          </Form.Item>
        </Form>
      </AppModal>
    </Card>
  )
}
