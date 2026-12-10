import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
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
import {
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  DownloadOutlined,
  InboxOutlined,
  PlusOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { downloadCsvRows } from '../../../shared/import/readFile'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList } from '../../../shared/components/CardList'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useRkasItems } from '../../finance/extras'
import {
  useCreateProcurement,
  useDeleteProcurement,
  useProcurementRequests,
  useReceiveProcurement,
  useSetProcurementStatus,
} from '../hooks'
import {
  PROCUREMENT_STATUS_LABEL,
  type ProcurementRequest,
  type ProcurementStatus,
} from '../types'

const STATUS_COLOR: Record<ProcurementStatus, string> = {
  draft: 'default',
  submitted: 'gold',
  approved: 'processing',
  rejected: 'red',
  purchased: 'green',
}

const rupiah = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value)

interface FormState {
  title: string
  description?: string
  item_name: string
  category?: string
  quantity: number
  unit_price: number
  rkas_item_id?: string
}

/** Pengadaan barang: usul, setujui, lalu terima menjadi barang inventaris. */
export function ProcurementTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite, canDelete } = usePermissions()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const query = useProcurementRequests()
  const rkasQuery = useRkasItems()
  const createMutation = useCreateProcurement()
  const statusMutation = useSetProcurementStatus()
  const receiveMutation = useReceiveProcurement()
  const deleteMutation = useDeleteProcurement()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<ProcurementStatus | undefined>()
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm<FormState>()

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) => {
      if (statusFilter && row.status !== statusFilter) return false
      return !q ? true : `${row.title} ${row.item_name} ${row.category ?? ''}`.toLowerCase().includes(q)
    })
  }, [query.data, search, statusFilter])

  const exportRows = () => {
    downloadCsvRows(
      `pengadaan-${dayjs().format('YYYYMMDD')}.csv`,
      ['Judul', 'Barang', 'Kategori', 'Jumlah', 'Harga satuan', 'Total', 'Status', 'Tanggal', 'RKAS'],
      rows.map((row) => [
        row.title,
        row.item_name,
        row.category ?? '',
        row.quantity,
        Number(row.unit_price),
        Number(row.total),
        PROCUREMENT_STATUS_LABEL[row.status],
        dayjs(row.requested_at).format('YYYY-MM-DD'),
        row.rkas?.label ?? '',
      ]),
    )
  }

  const rkasOptions = useMemo(
    () => (rkasQuery.data ?? []).map((row) => ({ value: row.id, label: row.label })),
    [rkasQuery.data],
  )

  const submit = async () => {
    const values = await form.validateFields()
    createMutation.mutate(
      {
        title: values.title,
        description: values.description,
        item_name: values.item_name,
        category: values.category,
        quantity: values.quantity,
        unit_price: values.unit_price,
        rkas_item_id: values.rkas_item_id,
      },
      {
        onSuccess: () => {
          message.success('Pengadaan diajukan')
          setOpen(false)
          form.resetFields()
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menyimpan pengadaan'),
      },
    )
  }

  const changeStatus = (id: string, status: ProcurementStatus) => {
    statusMutation.mutate(
      { id, status },
      {
        onSuccess: () => message.success(`Status: ${PROCUREMENT_STATUS_LABEL[status]}`),
        onError: (err: Error) => message.error(err.message || 'Gagal mengubah status'),
      },
    )
  }

  const receive = (id: string) => {
    receiveMutation.mutate(id, {
      onSuccess: () => message.success('Barang masuk inventaris dan realisasi RKAS diperbarui'),
      onError: (err: Error) => message.error(err.message || 'Gagal menerima pengadaan'),
    })
  }

  const actions = (row: ProcurementRequest) => (
    <Space size={0} wrap>
      {canWrite && row.status === 'submitted' && (
        <>
          <Tooltip title="Setujui">
            <Button
              type="text"
              icon={<CheckOutlined style={{ color: token.colorSuccess }} />}
              onClick={() => changeStatus(row.id, 'approved')}
            />
          </Tooltip>
          <Tooltip title="Tolak">
            <Button
              type="text"
              icon={<CloseOutlined style={{ color: token.colorError }} />}
              onClick={() => changeStatus(row.id, 'rejected')}
            />
          </Tooltip>
        </>
      )}
      {canWrite && row.status === 'approved' && (
        <Button size="small" type="primary" onClick={() => receive(row.id)} loading={receiveMutation.isPending}>
          Terima
        </Button>
      )}
      {canDelete && row.status !== 'purchased' && (
        <Popconfirm
          title="Hapus pengadaan ini?"
          onConfirm={() =>
            deleteMutation.mutate(row.id, {
              onSuccess: () => message.success('Dihapus'),
              onError: (err: Error) => message.error(err.message || 'Gagal menghapus pengadaan'),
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

  const columns: TableColumnsType<ProcurementRequest> = [
    { title: 'Usulan', dataIndex: 'title', key: 'title' },
    { title: 'Barang', dataIndex: 'item_name', key: 'item_name' },
    { title: 'Qty', dataIndex: 'quantity', key: 'quantity', width: 70, align: 'right' },
    {
      title: 'Total',
      dataIndex: 'total',
      key: 'total',
      width: 140,
      align: 'right',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{rupiah(v)}</span>,
    },
    {
      title: 'RKAS',
      key: 'rkas',
      width: 150,
      responsive: ['lg'],
      render: (_, row) => row.rkas?.label ?? '—',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (v: ProcurementStatus) => <Tag color={STATUS_COLOR[v]}>{PROCUREMENT_STATUS_LABEL[v]}</Tag>,
    },
    {
      title: 'Diajukan',
      dataIndex: 'requested_at',
      key: 'requested_at',
      width: 120,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
    },
    { title: 'Aksi', key: 'actions', width: 160, render: (_, row) => actions(row) },
  ]

  return (
    <Card styles={{ body: { padding: 16 } }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <Input
          allowClear
          placeholder="Cari usulan atau barang…"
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
          options={(Object.keys(PROCUREMENT_STATUS_LABEL) as ProcurementStatus[]).map((key) => ({
            value: key,
            label: PROCUREMENT_STATUS_LABEL[key],
          }))}
        />
        <Button icon={<DownloadOutlined />} onClick={exportRows} disabled={rows.length === 0}>
          Ekspor
        </Button>
        {canWrite && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            Usul Pengadaan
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
          emptyText={<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada pengadaan" />}
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 6, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.item_name}</span>
                <Tag color={STATUS_COLOR[row.status]} style={{ marginInlineEnd: 0 }}>
                  {PROCUREMENT_STATUS_LABEL[row.status]}
                </Tag>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {row.title} · {row.quantity}× {rupiah(Number(row.unit_price))} ={' '}
                {rupiah(Number(row.total))}
              </div>
              {actions(row)}
            </div>
          )}
        />
      ) : (
        <Table<ProcurementRequest>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={rows}
          loading={query.isPending}
          scroll={{ x: true }}
          pagination={{ pageSize: 15, showSizeChanger: false }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada pengadaan" /> }}
        />
      )}

      <AppModal
        title="Usul Pengadaan"
        subtitle="Setelah disetujui dan diterima, barang otomatis masuk inventaris."
        icon={<InboxOutlined />}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        okText="Ajukan"
        cancelText="Batal"
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ quantity: 1, unit_price: 0 }}
        >
          <Form.Item name="title" label="Judul usulan" rules={[{ required: true, message: 'Isi judul' }]}>
            <Input maxLength={160} />
          </Form.Item>
          <Form.Item name="item_name" label="Nama barang" rules={[{ required: true, message: 'Isi nama barang' }]}>
            <Input maxLength={160} />
          </Form.Item>
          <Form.Item name="category" label="Kategori">
            <Input maxLength={60} />
          </Form.Item>
          <Form.Item name="quantity" label="Jumlah" rules={[{ required: true }]}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="unit_price" label="Harga satuan" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="rkas_item_id" label="Mata anggaran RKAS">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Tanpa RKAS"
              options={rkasOptions}
              loading={rkasQuery.isPending}
            />
          </Form.Item>
          <Form.Item name="description" label="Keterangan">
            <Input.TextArea rows={3} maxLength={1000} />
          </Form.Item>
        </Form>
      </AppModal>
    </Card>
  )
}
