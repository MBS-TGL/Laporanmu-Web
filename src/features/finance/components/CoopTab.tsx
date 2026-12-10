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
  Switch,
  Table,
  Tooltip,
  theme,
  type TableColumnsType,
} from 'antd'
import { DeleteOutlined, PlusOutlined, ShopOutlined, WalletOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList } from '../../../shared/components/CardList'
import { StatChip } from '../../../shared/components/StatChip'
import { StudentSelect } from '../../../shared/components/StudentSelect'
import { formatRupiah } from '../sppUtil'
import {
  useCoopCheckout,
  useCoopProducts,
  useCoopSales,
  useCreateCoopProduct,
  useDeleteCoopProduct,
  type CoopProduct,
  type CoopSale,
} from '../extras'

interface CheckoutForm {
  product_id: string
  quantity: number
  student_id?: string
  use_savings: boolean
  sold_at: Dayjs
  note?: string
}

/** Koperasi: katalog barang, penjualan, dan potong tabungan santri. */
export function CoopTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const productsQuery = useCoopProducts()
  const salesQuery = useCoopSales()
  const createProduct = useCreateCoopProduct()
  const deleteProduct = useDeleteCoopProduct()
  const checkout = useCoopCheckout()

  const [productOpen, setProductOpen] = useState(false)
  const [saleOpen, setSaleOpen] = useState(false)
  const [productForm] = Form.useForm<{ name: string; sku?: string; price: number; stock: number }>()
  const [saleForm] = Form.useForm<CheckoutForm>()
  const selectedProductId = Form.useWatch('product_id', saleForm)
  const useSavings = Form.useWatch('use_savings', saleForm)

  const productOptions = useMemo(
    () =>
      (productsQuery.data ?? []).map((p) => ({
        value: p.id,
        label: `${p.name} · ${formatRupiah(p.price)} · stok ${p.stock}`,
      })),
    [productsQuery.data],
  )

  const selectedProduct = useMemo(
    () => (productsQuery.data ?? []).find((p) => p.id === selectedProductId),
    [productsQuery.data, selectedProductId],
  )

  const totalSales = useMemo(
    () => (salesQuery.data ?? []).reduce((sum, sale) => sum + Number(sale.total ?? 0), 0),
    [salesQuery.data],
  )

  const productColumns: TableColumnsType<CoopProduct> = [
    { title: 'Produk', dataIndex: 'name', key: 'name' },
    { title: 'SKU', dataIndex: 'sku', key: 'sku', width: 120, render: (v: string | null) => v || '—' },
    {
      title: 'Harga',
      dataIndex: 'price',
      key: 'price',
      width: 130,
      align: 'right',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(v)}</span>,
    },
    {
      title: 'Stok',
      dataIndex: 'stock',
      key: 'stock',
      width: 90,
      align: 'right',
      render: (v: number) => (
        <span style={{ fontVariantNumeric: 'tabular-nums', color: v === 0 ? token.colorError : undefined }}>
          {v}
        </span>
      ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 80,
      render: (_, row) => (
        <Popconfirm
          title="Hapus produk ini?"
          onConfirm={() =>
            deleteProduct.mutate(row.id, {
              onSuccess: () => message.success('Dihapus'),
              onError: (err: Error) => message.error(err.message || 'Gagal menghapus produk'),
            })
          }
          okText="Hapus"
          cancelText="Batal"
        >
          <Tooltip title="Hapus">
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Tooltip>
        </Popconfirm>
      ),
    },
  ]

  const saleColumns: TableColumnsType<CoopSale> = [
    { title: 'Produk', key: 'product', render: (_, row) => row.products?.name ?? '—' },
    { title: 'Santri', key: 'student', render: (_, row) => row.student?.name ?? '—' },
    { title: 'Jumlah', dataIndex: 'quantity', key: 'quantity', width: 90, align: 'right' },
    {
      title: 'Total',
      dataIndex: 'total',
      key: 'total',
      width: 140,
      align: 'right',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(v)}</span>,
    },
    {
      title: 'Tanggal',
      dataIndex: 'sold_at',
      key: 'sold_at',
      width: 120,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
    },
  ]

  const submitProduct = async () => {
    const values = await productForm.validateFields()
    createProduct.mutate(values, {
      onSuccess: () => {
        message.success('Produk ditambahkan')
        setProductOpen(false)
        productForm.resetFields()
      },
      onError: (err: Error) => message.error(err.message || 'Gagal menambah produk'),
    })
  }

  const submitSale = async () => {
    const values = await saleForm.validateFields()
    checkout.mutate(
      {
        product_id: values.product_id,
        quantity: values.quantity,
        student_id: values.student_id ?? null,
        use_savings: values.use_savings,
        sold_at: values.sold_at.format('YYYY-MM-DD'),
        note: values.note,
      },
      {
        onSuccess: (result) => {
          const rest =
            result.savings_balance === null || result.savings_balance === undefined
              ? ''
              : ` · sisa tabungan ${formatRupiah(Number(result.savings_balance))}`
          message.success(`Penjualan ${formatRupiah(Number(result.total))}${rest}`)
          setSaleOpen(false)
          saleForm.resetFields()
        },
        onError: (err: Error) => message.error(err.message || 'Gagal mencatat penjualan'),
      },
    )
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Space wrap>
        <StatChip
          icon={<ShopOutlined />}
          label="Produk"
          value={productsQuery.data?.length ?? 0}
          color="indigo"
          loading={productsQuery.isPending}
        />
        <StatChip
          icon={<WalletOutlined />}
          label="Total penjualan"
          value={formatRupiah(totalSales)}
          color="emerald"
          loading={salesQuery.isPending}
        />
      </Space>

      <Card
        title="Produk Koperasi"
        styles={{ body: { padding: 16 } }}
        extra={
          <Button icon={<PlusOutlined />} onClick={() => setProductOpen(true)}>
            Tambah Produk
          </Button>
        }
      >
        {isMobile ? (
          <CardList
            flush
            items={productsQuery.data ?? []}
            loading={productsQuery.isPending}
            getKey={(row) => row.id}
            pagination={{ pageSize: 8 }}
            emptyText={<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada produk" />}
            renderRow={(row) => (
              <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontWeight: 600 }}>{row.name}</span>
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(row.price)}</span>
                </div>
                <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                  Stok {row.stock}
                  {row.sku ? ` · ${row.sku}` : ''}
                </div>
              </div>
            )}
          />
        ) : (
          <Table<CoopProduct>
            rowKey="id"
            size="small"
            columns={productColumns}
            dataSource={productsQuery.data ?? []}
            loading={productsQuery.isPending}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            scroll={{ x: true }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada produk" /> }}
          />
        )}
      </Card>

      <Card
        title="Penjualan"
        styles={{ body: { padding: 16 } }}
        extra={
          <Button icon={<PlusOutlined />} onClick={() => setSaleOpen(true)}>
            Catat Penjualan
          </Button>
        }
      >
        {isMobile ? (
          <CardList
            flush
            items={salesQuery.data ?? []}
            loading={salesQuery.isPending}
            getKey={(row) => row.id}
            pagination={{ pageSize: 8 }}
            emptyText={<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada penjualan" />}
            renderRow={(row) => (
              <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontWeight: 600 }}>{row.products?.name ?? '—'}</span>
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(Number(row.total))}</span>
                </div>
                <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                  {row.student?.name ?? 'Tanpa santri'} · {row.quantity}× ·{' '}
                  {dayjs(row.sold_at).format('DD/MM/YYYY')}
                </div>
              </div>
            )}
          />
        ) : (
          <Table<CoopSale>
            rowKey="id"
            size="small"
            columns={saleColumns}
            dataSource={salesQuery.data ?? []}
            loading={salesQuery.isPending}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            scroll={{ x: true }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada penjualan" /> }}
          />
        )}
      </Card>

      <AppModal
        title="Tambah Produk"
        icon={<PlusOutlined />}
        open={productOpen}
        onCancel={() => setProductOpen(false)}
        onOk={() => void submitProduct()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createProduct.isPending}
        destroyOnHidden
      >
        <Form form={productForm} layout="vertical" initialValues={{ stock: 0, price: 0 }}>
          <Form.Item name="name" label="Nama produk" rules={[{ required: true, message: 'Isi nama' }]}>
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item name="sku" label="SKU">
            <Input maxLength={40} />
          </Form.Item>
          <Form.Item name="price" label="Harga" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="stock" label="Stok" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </AppModal>

      <AppModal
        title="Catat Penjualan"
        subtitle="Stok berkurang otomatis. Tabungan opsional untuk santri."
        icon={<PlusOutlined />}
        open={saleOpen}
        onCancel={() => setSaleOpen(false)}
        onOk={() => void submitSale()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={checkout.isPending}
        destroyOnHidden
      >
        <Form
          form={saleForm}
          layout="vertical"
          initialValues={{ quantity: 1, use_savings: false, sold_at: dayjs() }}
        >
          <Form.Item name="product_id" label="Produk" rules={[{ required: true, message: 'Pilih produk' }]}>
            <Select showSearch optionFilterProp="label" options={productOptions} />
          </Form.Item>

          {selectedProduct && (
            <div style={{ marginBottom: 12, fontSize: 12.5, color: token.colorTextSecondary }}>
              Harga {formatRupiah(selectedProduct.price)} · stok tersedia {selectedProduct.stock}
            </div>
          )}

          <Form.Item name="quantity" label="Jumlah" rules={[{ required: true }]}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item name="use_savings" label="Bayar dari tabungan" valuePropName="checked">
            <Switch />
          </Form.Item>

          <Form.Item
            name="student_id"
            label={useSavings ? 'Santri (wajib)' : 'Santri (opsional)'}
            rules={useSavings ? [{ required: true, message: 'Pilih santri' }] : undefined}
          >
            <StudentSelect />
          </Form.Item>

          <Form.Item name="sold_at" label="Tanggal" rules={[{ required: true }]}>
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item name="note" label="Catatan">
            <Input.TextArea rows={2} maxLength={300} />
          </Form.Item>
        </Form>
      </AppModal>
    </div>
  )
}
