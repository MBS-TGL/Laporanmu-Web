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
  Table,
  Tooltip,
  theme,
  type TableColumnsType,
} from 'antd'
import { AccountBookOutlined, CheckCircleOutlined, EditOutlined, PlusOutlined, WalletOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList } from '../../../shared/components/CardList'
import { StatChip } from '../../../shared/components/StatChip'
import { formatRupiah } from '../sppUtil'
import { useCreateRkasItem, useRkasItems, useUpdateRkasRealized, type RkasItem } from '../extras'

/** RKAS: rencana vs realisasi anggaran per mata anggaran. */
export function RkasTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const query = useRkasItems()
  const createMutation = useCreateRkasItem()
  const realizedMutation = useUpdateRkasRealized()

  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<RkasItem | null>(null)
  const [createForm] = Form.useForm<{
    category: string
    label: string
    planned_amount: number
    started_at: Dayjs
    note?: string
  }>()
  const [realizedForm] = Form.useForm<{ realized_amount: number }>()

  const totals = useMemo(() => {
    const rows = query.data ?? []
    return {
      planned: rows.reduce((sum, row) => sum + Number(row.planned_amount ?? 0), 0),
      realized: rows.reduce((sum, row) => sum + Number(row.realized_amount ?? 0), 0),
    }
  }, [query.data])

  const columns: TableColumnsType<RkasItem> = [
    { title: 'Mata anggaran', dataIndex: 'label', key: 'label' },
    { title: 'Kategori', dataIndex: 'category', key: 'category', width: 140 },
    {
      title: 'Rencana',
      dataIndex: 'planned_amount',
      key: 'planned_amount',
      width: 150,
      align: 'right',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(v)}</span>,
    },
    {
      title: 'Realisasi',
      dataIndex: 'realized_amount',
      key: 'realized_amount',
      width: 150,
      align: 'right',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(v)}</span>,
    },
    {
      title: 'Sisa',
      key: 'remaining',
      width: 150,
      align: 'right',
      render: (_, row) => {
        const remaining = Number(row.planned_amount ?? 0) - Number(row.realized_amount ?? 0)
        return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(remaining)}</span>
      },
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 80,
      render: (_, row) => (
        <Tooltip title="Ubah realisasi">
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => {
              setEditing(row)
              realizedForm.setFieldsValue({ realized_amount: Number(row.realized_amount ?? 0) })
            }}
          />
        </Tooltip>
      ),
    },
  ]

  const submitCreate = async () => {
    const values = await createForm.validateFields()
    createMutation.mutate(
      {
        category: values.category,
        label: values.label,
        planned_amount: values.planned_amount,
        started_at: values.started_at.format('YYYY-MM-DD'),
        note: values.note,
      },
      {
        onSuccess: () => {
          message.success('Mata anggaran ditambahkan')
          setCreateOpen(false)
          createForm.resetFields()
        },
      },
    )
  }

  const submitRealized = async () => {
    if (!editing) return
    const values = await realizedForm.validateFields()
    realizedMutation.mutate(
      { id: editing.id, realized_amount: values.realized_amount },
      {
        onSuccess: () => {
          message.success('Realisasi diperbarui')
          setEditing(null)
        },
      },
    )
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <StatChip icon={<AccountBookOutlined />} label="Rencana" value={formatRupiah(totals.planned)} color="indigo" loading={query.isPending} />
        <StatChip icon={<CheckCircleOutlined />} label="Realisasi" value={formatRupiah(totals.realized)} color="emerald" loading={query.isPending} />
        <StatChip
          icon={<WalletOutlined />}
          label="Sisa"
          value={formatRupiah(totals.planned - totals.realized)}
          color="amber"
          loading={query.isPending}
        />
      </div>

      <Card
        title="Rencana & Realisasi"
        styles={{ body: { padding: 16 } }}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
            Tambah Mata Anggaran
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
            emptyText={<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada mata anggaran" />}
            renderRow={(row) => {
              const remaining = Number(row.planned_amount ?? 0) - Number(row.realized_amount ?? 0)
              return (
                <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontWeight: 600 }}>{row.label}</span>
                    <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(remaining)}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                    Rencana {formatRupiah(Number(row.planned_amount))} · realisasi{' '}
                    {formatRupiah(Number(row.realized_amount))}
                  </div>
                </div>
              )
            }}
          />
        ) : (
          <Table<RkasItem>
            rowKey="id"
            size="small"
            columns={columns}
            dataSource={query.data ?? []}
            loading={query.isPending}
            pagination={{ pageSize: 15, showSizeChanger: false }}
            scroll={{ x: true }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada mata anggaran" /> }}
          />
        )}
      </Card>

      <AppModal
        title="Tambah Mata Anggaran"
        icon={<PlusOutlined />}
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => void submitCreate()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form form={createForm} layout="vertical" initialValues={{ category: 'operasional', started_at: dayjs() }}>
          <Form.Item name="label" label="Mata anggaran" rules={[{ required: true, message: 'Isi nama' }]}>
            <Input maxLength={160} />
          </Form.Item>
          <Form.Item name="category" label="Kategori" rules={[{ required: true }]}>
            <Input maxLength={60} />
          </Form.Item>
          <Form.Item name="planned_amount" label="Rencana" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="started_at" label="Tanggal mulai">
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="note" label="Catatan">
            <Input.TextArea rows={2} maxLength={300} />
          </Form.Item>
        </Form>
      </AppModal>

      <AppModal
        title="Ubah Realisasi"
        subtitle={editing ? editing.label : undefined}
        icon={<EditOutlined />}
        open={editing !== null}
        onCancel={() => setEditing(null)}
        onOk={() => void submitRealized()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={realizedMutation.isPending}
        destroyOnHidden
      >
        <Form form={realizedForm} layout="vertical">
          <Form.Item name="realized_amount" label="Realisasi" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </AppModal>
    </div>
  )
}
