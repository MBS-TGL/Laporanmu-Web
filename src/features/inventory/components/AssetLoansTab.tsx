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
import { CheckOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList } from '../../../shared/components/CardList'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useEmployeesBrief } from '../../employees/hooks'
import {
  useAssetLoans,
  useCreateAssetLoan,
  useDeleteAssetLoan,
  useItems,
  useReturnAssetLoan,
} from '../hooks'
import type { AssetLoan, AssetLoanStatus } from '../types'

const STATUS_COLOR: Record<AssetLoanStatus, string> = {
  borrowed: 'blue',
  returned: 'green',
}

const STATUS_LABEL: Record<AssetLoanStatus, string> = {
  borrowed: 'Dipinjam',
  returned: 'Kembali',
}

interface LoanFormState {
  item_id: string
  borrower_id?: string
  quantity: number
  borrowed_at: Dayjs
  due_date?: Dayjs
  note?: string
}

/** Peminjaman aset: siapa memegang barang apa dan kapan harus kembali. */
export function AssetLoansTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const query = useAssetLoans()
  const itemsQuery = useItems()
  const employeesQuery = useEmployeesBrief()
  const createMutation = useCreateAssetLoan()
  const returnMutation = useReturnAssetLoan()
  const deleteMutation = useDeleteAssetLoan()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<AssetLoanStatus | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [form] = Form.useForm<LoanFormState>()

  const itemOptions = useMemo(
    () => (itemsQuery.data ?? []).map((item) => ({ value: item.id, label: item.name })),
    [itemsQuery.data],
  )
  const employeeOptions = useMemo(
    () => (employeesQuery.data ?? []).map((item) => ({ value: item.id, label: item.name })),
    [employeesQuery.data],
  )

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) => {
      if (statusFilter && row.status !== statusFilter) return false
      if (!q) return true
      return `${row.items?.name ?? ''} ${row.borrower?.name ?? ''} ${row.note ?? ''}`
        .toLowerCase()
        .includes(q)
    })
  }, [query.data, search, statusFilter])

  const submit = async () => {
    const values = await form.validateFields()
    createMutation.mutate(
      {
        item_id: values.item_id,
        borrower_id: values.borrower_id,
        quantity: values.quantity,
        borrowed_at: values.borrowed_at.format('YYYY-MM-DD'),
        due_date: values.due_date?.format('YYYY-MM-DD'),
        note: values.note,
      },
      {
        onSuccess: () => {
          message.success('Peminjaman dicatat')
          setFormOpen(false)
          form.resetFields()
        },
        onError: (err: Error) => message.error(err.message || 'Gagal mencatat peminjaman'),
      },
    )
  }

  const columns: TableColumnsType<AssetLoan> = [
    { title: 'Barang', key: 'item', render: (_, row) => row.items?.name ?? '—' },
    {
      title: 'Peminjam',
      key: 'borrower',
      width: 170,
      render: (_, row) => row.borrower?.name ?? '—',
    },
    {
      title: 'Jumlah',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 90,
      align: 'right',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span>,
    },
    {
      title: 'Dipinjam',
      dataIndex: 'borrowed_at',
      key: 'borrowed_at',
      width: 120,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
    },
    {
      title: 'Jatuh tempo',
      dataIndex: 'due_date',
      key: 'due_date',
      width: 130,
      render: (v: string | null) => (v ? dayjs(v).format('DD/MM/YYYY') : '—'),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (v: AssetLoanStatus) => <Tag color={STATUS_COLOR[v]}>{STATUS_LABEL[v]}</Tag>,
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 110,
      render: (_, row) => (
        <Space size={0}>
          {canWrite && row.status === 'borrowed' && (
            <Tooltip title="Tandai kembali">
              <Button
                type="text"
                icon={<CheckOutlined style={{ color: token.colorSuccess }} />}
                onClick={() =>
                  returnMutation.mutate(
                    { id: row.id, returnedAt: dayjs().format('YYYY-MM-DD') },
                    {
                      onSuccess: () => message.success('Barang ditandai kembali'),
                      onError: (err: Error) =>
                        message.error(err.message || 'Gagal mengembalikan barang'),
                    },
                  )
                }
              />
            </Tooltip>
          )}
          {canWrite && (
            <Popconfirm
              title="Hapus catatan peminjaman ini?"
              onConfirm={() =>
                deleteMutation.mutate(row.id, {
                  onSuccess: () => message.success('Dihapus'),
                  // Tanpa pesan gagal, baris tetap ada setelah dikonfirmasi dan
                  // pengguna tidak tahu apakah penghapusan terkirim.
                  onError: (err: Error) => message.error(err.message || 'Gagal menghapus peminjaman'),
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
      ),
    },
  ]

  return (
    <Card styles={{ body: { padding: 16 } }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <Input
          allowClear
          placeholder="Cari barang atau peminjam…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          style={{ flex: '1 1 220px', minWidth: 180 }}
        />
        <Select
          allowClear
          placeholder="Semua status"
          value={statusFilter}
          onChange={(value) => setStatusFilter(value ?? undefined)}
          style={{ minWidth: 150 }}
          options={[
            { value: 'borrowed', label: 'Dipinjam' },
            { value: 'returned', label: 'Kembali' },
          ]}
        />
        {canWrite && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormOpen(true)}>
            Catat Peminjaman
          </Button>
        )}
      </div>

      {isMobile ? (
        <CardList
          flush
          items={rows}
          loading={query.isPending}
          getKey={(row) => row.id}
          pagination={{ pageSize: 10 }}
          emptyText={
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={search || statusFilter ? 'Tidak ada peminjaman yang cocok' : 'Belum ada peminjaman aset'}
            />
          }
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.items?.name ?? '—'}</span>
                <Tag color={STATUS_COLOR[row.status]} style={{ marginInlineEnd: 0 }}>
                  {STATUS_LABEL[row.status]}
                </Tag>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {row.borrower?.name ?? '—'} · {row.quantity} unit ·{' '}
                {dayjs(row.borrowed_at).format('DD/MM/YYYY')}
              </div>
            </div>
          )}
        />
      ) : (
        <Table<AssetLoan>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={rows}
          loading={query.isPending}
          scroll={{ x: true }}
          pagination={{ pageSize: 20, showSizeChanger: false }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={search || statusFilter ? 'Tidak ada peminjaman yang cocok' : 'Belum ada peminjaman aset'}
              />
            ),
          }}
        />
      )}

      <AppModal
        title="Catat Peminjaman Aset"
        subtitle="Barang keluar dari inventaris sampai ditandai kembali"
        icon={<PlusOutlined />}
        open={formOpen}
        onCancel={() => setFormOpen(false)}
        onOk={() => void submit()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" initialValues={{ quantity: 1, borrowed_at: dayjs() }}>
          <Form.Item name="item_id" label="Barang" rules={[{ required: true, message: 'Pilih barang' }]}>
            <Select showSearch optionFilterProp="label" options={itemOptions} />
          </Form.Item>
          <Form.Item name="borrower_id" label="Peminjam (pegawai)">
            <Select allowClear showSearch optionFilterProp="label" options={employeeOptions} />
          </Form.Item>
          <Form.Item name="quantity" label="Jumlah" rules={[{ required: true }]}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="borrowed_at" label="Tanggal pinjam" rules={[{ required: true }]}>
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="due_date" label="Jatuh tempo">
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="note" label="Catatan">
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        </Form>
      </AppModal>
    </Card>
  )
}
