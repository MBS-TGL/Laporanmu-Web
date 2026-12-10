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
  MinusCircleOutlined,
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
  rkas_item_id?: string
  items: { item_name: string; category?: string; quantity: number; unit_price: number }[]
}

const itemSummary = (row: ProcurementRequest): string => {
  const items = row.items ?? []
  if (items.length === 0) return row.item_name
  if (items.length === 1) return items[0].item_name
  return `${items[0].item_name} +${items.length - 1} lainnya`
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
      const haystack = `${row.title} ${row.item_name} ${row.category ?? ''} ${(row.items ?? [])
        .map((item) => item.item_name)
        .join(' ')}`
      return !q ? true : haystack.toLowerCase().includes(q)
    })
  }, [query.data, search, statusFilter])

  const exportRows = () => {
    downloadCsvRows(
      `pengadaan-${dayjs().format('YYYYMMDD')}.csv`,
      ['Judul', 'Barang', 'Kategori', 'Jumlah', 'Harga satuan', 'Total', 'Status', 'Tanggal', 'RKAS'],
      rows.map((row) => [
        row.title,
        itemSummary(row),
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
        rkas_item_id: values.rkas_item_id,
        items: values.items,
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
    { title: 'Barang', key: 'items', render: (_, row) => itemSummary(row) },
    {
      title: 'Qty',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 70,
      align: 'right',
    },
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
                <span style={{ fontWeight: 600 }}>{itemSummary(row)}</span>
                <Tag color={STATUS_COLOR[row.status]} style={{ marginInlineEnd: 0 }}>
                  {PROCUREMENT_STATUS_LABEL[row.status]}
                </Tag>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {row.title} · {row.quantity}× · {rupiah(Number(row.total))}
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
          initialValues={{ items: [{ quantity: 1, unit_price: 0 }] }}
        >
          <Form.Item name="title" label="Judul usulan" rules={[{ required: true, message: 'Isi judul' }]}>
            <Input maxLength={160} />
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

          <div style={{ fontWeight: 600, margin: '4px 0 8px' }}>Daftar Barang</div>
          <Form.List
            name="items"
            rules={[
              {
                validator: async (_, items) => {
                  if (!items || items.length === 0) {
                    throw new Error('Tambahkan minimal satu barang')
                  }
                },
              },
            ]}
          >
            {(fields, { add, remove }, { errors }) => (
              <>
                {fields.map((field) => (
                  <Card
                    key={field.key}
                    size="small"
                    styles={{ body: { padding: 12 } }}
                    style={{ marginBottom: 8 }}
                  >
                    <Form.Item
                      name={[field.name, 'item_name']}
                      rules={[{ required: true, message: 'Isi nama barang' }]}
                      style={{ marginBottom: 8 }}
                    >
                      <Input placeholder="Nama barang" maxLength={160} />
                    </Form.Item>
                    <Space size={8} wrap>
                      <Form.Item name={[field.name, 'category']} style={{ marginBottom: 8 }}>
                        <Input placeholder="Kategori" maxLength={60} />
                      </Form.Item>
                      <Form.Item
                        name={[field.name, 'quantity']}
                        rules={[{ required: true, message: 'Qty' }]}
                        style={{ marginBottom: 8 }}
                      >
                        <InputNumber min={1} placeholder="Qty" style={{ width: 90 }} />
                      </Form.Item>
                      <Form.Item
                        name={[field.name, 'unit_price']}
                        rules={[{ required: true, message: 'Harga' }]}
                        style={{ marginBottom: 8 }}
                      >
                        <InputNumber min={0} placeholder="Harga satuan" style={{ width: 150 }} />
                      </Form.Item>
                      {fields.length > 1 && (
                        <Button
                          type="text"
                          danger
                          size="small"
                          icon={<MinusCircleOutlined />}
                          onClick={() => remove(field.name)}
                        >
                          Hapus
                        </Button>
                      )}
                    </Space>
                  </Card>
                ))}
                <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add({ quantity: 1, unit_price: 0 })}>
                  Tambah Barang
                </Button>
                <Form.ErrorList errors={errors} />
              </>
            )}
          </Form.List>

          <Form.Item name="description" label="Keterangan" style={{ marginTop: 12 }}>
            <Input.TextArea rows={3} maxLength={1000} />
          </Form.Item>
        </Form>
      </AppModal>
    </Card>
  )
}
