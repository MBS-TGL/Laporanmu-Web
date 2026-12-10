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
  Select,
  Space,
  Table,
  theme,
  type TableColumnsType,
} from 'antd'
import { HeartOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList } from '../../../shared/components/CardList'
import { StatChip } from '../../../shared/components/StatChip'
import { formatRupiah } from '../sppUtil'
import { useCreateZisDonation, useZisDonations, type ZisDonation } from '../extras'

const TYPE_OPTIONS = [
  { value: 'wali', label: 'Wali' },
  { value: 'santri', label: 'Santri' },
  { value: 'umum', label: 'Umum' },
]

const METHOD_OPTIONS = [
  { value: 'cash', label: 'Tunai' },
  { value: 'transfer', label: 'Transfer' },
]

/** Penerimaan ZIS (zakat, infak, sedekah). */
export function ZisTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const query = useZisDonations()
  const createMutation = useCreateZisDonation()
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm<{
    donor_name: string
    donor_type: ZisDonation['donor_type']
    amount: number
    method: ZisDonation['method']
    received_at: Dayjs
    note?: string
  }>()

  const total = useMemo(
    () => (query.data ?? []).reduce((sum, row) => sum + Number(row.amount ?? 0), 0),
    [query.data],
  )

  const columns: TableColumnsType<ZisDonation> = [
    { title: 'Donatur', dataIndex: 'donor_name', key: 'donor_name' },
    { title: 'Jenis', dataIndex: 'donor_type', key: 'donor_type', width: 100 },
    {
      title: 'Nominal',
      dataIndex: 'amount',
      key: 'amount',
      width: 140,
      align: 'right',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(v)}</span>,
    },
    { title: 'Metode', dataIndex: 'method', key: 'method', width: 110 },
    {
      title: 'Tanggal',
      dataIndex: 'received_at',
      key: 'received_at',
      width: 120,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
    },
    { title: 'Catatan', dataIndex: 'note', key: 'note', render: (v: string | null) => v || '—' },
  ]

  const submit = async () => {
    const values = await form.validateFields()
    createMutation.mutate(
      { ...values, received_at: values.received_at.format('YYYY-MM-DD') },
      {
        onSuccess: () => {
          message.success('Penerimaan dicatat')
          setOpen(false)
          form.resetFields()
        },
        // Jalur uang: gagal tanpa pesan berarti donasi dianggap tercatat.
        onError: (err: Error) => message.error(err.message || 'Gagal mencatat penerimaan'),
      },
    )
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Space wrap>
        <StatChip icon={<HeartOutlined />} label="Total diterima" value={formatRupiah(total)} color="emerald" loading={query.isPending} />
      </Space>
      <Card
        title="Penerimaan ZIS"
        styles={{ body: { padding: 16 } }}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            Catat Penerimaan
          </Button>
        }
      >
        {isMobile ? (
          <CardList
            flush
            items={query.data ?? []}
            loading={query.isPending}
            getKey={(row) => row.id}
            pagination={{ pageSize: 10 }}
            emptyText={<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada penerimaan" />}
            renderRow={(row) => (
              <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontWeight: 600 }}>{row.donor_name}</span>
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(Number(row.amount))}</span>
                </div>
                <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                  {row.donor_type} · {row.method} · {dayjs(row.received_at).format('DD/MM/YYYY')}
                </div>
              </div>
            )}
          />
        ) : (
          <Table<ZisDonation>
            rowKey="id"
            size="small"
            columns={columns}
            dataSource={query.data ?? []}
            loading={query.isPending}
            pagination={{ pageSize: 15, showSizeChanger: false }}
            scroll={{ x: true }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada penerimaan" /> }}
          />
        )}
      </Card>

      <AppModal
        title="Catat Penerimaan ZIS"
        icon={<PlusOutlined />}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" initialValues={{ donor_type: 'umum', method: 'cash', received_at: dayjs() }}>
          <Form.Item name="donor_name" label="Nama donatur" rules={[{ required: true, message: 'Isi nama' }]}>
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item name="donor_type" label="Jenis donatur" rules={[{ required: true }]}>
            <Select options={TYPE_OPTIONS} />
          </Form.Item>
          <Form.Item name="amount" label="Nominal" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="method" label="Metode" rules={[{ required: true }]}>
            <Select options={METHOD_OPTIONS} />
          </Form.Item>
          <Form.Item name="received_at" label="Tanggal" rules={[{ required: true }]}>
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
