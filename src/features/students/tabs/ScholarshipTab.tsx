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
  Table,
  Tag,
  Tooltip,
  theme,
  type TableColumnsType,
} from 'antd'
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList } from '../../../shared/components/CardList'
import { StudentSelect } from '../../../shared/components/StudentSelect'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useCreateScholarship, useDeleteScholarship, useScholarships, type Scholarship } from '../scholarship'

const rupiah = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value)

interface FormState {
  student_id?: string
  name: string
  type: Scholarship['type']
  amount: number
  period_start: Dayjs
  period_end?: Dayjs
  note?: string
}

/** Beasiswa santri: sumber, nominal, dan masa berlaku. */
export function ScholarshipTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const query = useScholarships()
  const createMutation = useCreateScholarship()
  const deleteMutation = useDeleteScholarship()

  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm<FormState>()

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) =>
      !q ? true : `${row.student?.name ?? ''} ${row.name}`.toLowerCase().includes(q),
    )
  }, [query.data, search])

  const columns: TableColumnsType<Scholarship> = [
    { title: 'Santri', key: 'student', render: (_, row) => row.student?.name ?? '—' },
    { title: 'Beasiswa', dataIndex: 'name', key: 'name' },
    {
      title: 'Jenis',
      dataIndex: 'type',
      key: 'type',
      width: 110,
      render: (v: Scholarship['type']) => <Tag>{v === 'internal' ? 'Internal' : 'Eksternal'}</Tag>,
    },
    {
      title: 'Nominal',
      dataIndex: 'amount',
      key: 'amount',
      width: 150,
      align: 'right',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{rupiah(v)}</span>,
    },
    {
      title: 'Periode',
      key: 'period',
      width: 200,
      render: (_, row) =>
        `${dayjs(row.period_start).format('DD/MM/YYYY')}${row.period_end ? ` – ${dayjs(row.period_end).format('DD/MM/YYYY')}` : ''}`,
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 70,
      render: (_, row) =>
        canWrite ? (
          <Popconfirm
            title="Hapus beasiswa ini?"
            onConfirm={() =>
              deleteMutation.mutate(row.id, { onSuccess: () => message.success('Dihapus') })
            }
            okText="Hapus"
            cancelText="Batal"
          >
            <Tooltip title="Hapus">
              <Button type="text" danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
        ) : null,
    },
  ]

  const submit = async () => {
    const values = await form.validateFields()
    createMutation.mutate(
      {
        student_id: values.student_id as string,
        name: values.name,
        type: values.type,
        amount: values.amount,
        period_start: values.period_start.format('YYYY-MM-DD'),
        period_end: values.period_end?.format('YYYY-MM-DD'),
        note: values.note,
      },
      {
        onSuccess: () => {
          message.success('Beasiswa dicatat')
          setOpen(false)
          form.resetFields()
        },
      },
    )
  }

  return (
    <Card styles={{ body: { padding: 16 } }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <Input
          allowClear
          placeholder="Cari santri atau nama beasiswa…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          style={{ flex: '1 1 220px', minWidth: 180 }}
        />
        {canWrite && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            Tambah Beasiswa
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
              description={search ? 'Tidak ada yang cocok' : 'Belum ada beasiswa'}
            />
          }
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.student?.name ?? '—'}</span>
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>{rupiah(Number(row.amount))}</span>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {row.name} · {row.type === 'internal' ? 'Internal' : 'Eksternal'}
              </div>
            </div>
          )}
        />
      ) : (
        <Table<Scholarship>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={rows}
          loading={query.isPending}
          scroll={{ x: true }}
          pagination={{ pageSize: 15, showSizeChanger: false }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={search ? 'Tidak ada yang cocok' : 'Belum ada beasiswa'}
              />
            ),
          }}
        />
      )}

      <AppModal
        title="Tambah Beasiswa"
        subtitle="Catat sumber, nominal, dan masa berlaku"
        icon={<PlusOutlined />}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" initialValues={{ type: 'internal', amount: 0, period_start: dayjs() }}>
          <Form.Item name="student_id" label="Santri" rules={[{ required: true, message: 'Pilih santri' }]}>
            <StudentSelect />
          </Form.Item>
          <Form.Item name="name" label="Nama beasiswa" rules={[{ required: true, message: 'Isi nama' }]}>
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item name="type" label="Jenis" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'internal', label: 'Internal' },
                { value: 'eksternal', label: 'Eksternal' },
              ]}
            />
          </Form.Item>
          <Form.Item name="amount" label="Nominal" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="period_start" label="Mulai" rules={[{ required: true }]}>
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="period_end" label="Selesai">
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="note" label="Catatan">
            <Input.TextArea rows={2} maxLength={300} />
          </Form.Item>
        </Form>
      </AppModal>
    </Card>
  )
}
