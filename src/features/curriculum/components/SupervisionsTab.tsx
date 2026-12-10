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
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList } from '../../../shared/components/CardList'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useEmployeesBrief } from '../../employees/hooks'
import {
  useCreateSupervision,
  useDeleteSupervision,
  useSupervisions,
  useUpdateSupervision,
} from '../hooks'
import {
  SUPERVISION_STATUS_LABEL,
  type Supervision,
  type SupervisionStatus,
} from '../types'

const STATUS_COLOR: Record<SupervisionStatus, string> = {
  planned: 'blue',
  done: 'green',
  follow_up: 'gold',
}

const STATUS_OPTIONS = (Object.keys(SUPERVISION_STATUS_LABEL) as SupervisionStatus[]).map(
  (status) => ({ value: status, label: SUPERVISION_STATUS_LABEL[status] }),
)

interface SupervisionFormState {
  supervisor_id?: string
  employee_id: string
  scheduled_at: Dayjs
  score?: number
  findings?: string
  follow_up?: string
  status: SupervisionStatus
}

/** Supervisi pembelajaran: pengawas menilai pegawai, lengkap temuan & tindak lanjut. */
export function SupervisionsTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const query = useSupervisions()
  const employeesQuery = useEmployeesBrief()
  const createMutation = useCreateSupervision()
  const updateMutation = useUpdateSupervision()
  const deleteMutation = useDeleteSupervision()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<SupervisionStatus | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Supervision | null>(null)
  const [form] = Form.useForm<SupervisionFormState>()

  const employeeOptions = useMemo(
    () => (employeesQuery.data ?? []).map((item) => ({ value: item.id, label: item.name })),
    [employeesQuery.data],
  )

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) => {
      if (statusFilter && row.status !== statusFilter) return false
      if (!q) return true
      return `${row.employee?.name ?? ''} ${row.supervisor?.name ?? ''}`
        .toLowerCase()
        .includes(q)
    })
  }, [query.data, search, statusFilter])

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    setFormOpen(true)
  }

  const openEdit = (row: Supervision) => {
    setEditing(row)
    form.setFieldsValue({
      supervisor_id: row.supervisor_id ?? undefined,
      employee_id: row.employee_id,
      scheduled_at: dayjs(row.scheduled_at),
      score: row.score ?? undefined,
      findings: row.findings ?? undefined,
      follow_up: row.follow_up ?? undefined,
      status: row.status,
    })
    setFormOpen(true)
  }

  const submit = async () => {
    const values = await form.validateFields()
    const payload = {
      supervisor_id: values.supervisor_id,
      employee_id: values.employee_id,
      scheduled_at: values.scheduled_at.format('YYYY-MM-DD'),
      score: values.score,
      findings: values.findings,
      follow_up: values.follow_up,
      status: values.status,
    }
    const options = {
      onSuccess: () => {
        message.success(editing ? 'Supervisi diperbarui' : 'Supervisi ditambahkan')
        setFormOpen(false)
        form.resetFields()
      },
    }
    if (editing) updateMutation.mutate({ id: editing.id, values: payload }, options)
    else createMutation.mutate(payload, options)
  }

  const columns: TableColumnsType<Supervision> = [
    { title: 'Pegawai dinilai', key: 'employee', render: (_, row) => row.employee?.name ?? '—' },
    {
      title: 'Pengawas',
      key: 'supervisor',
      width: 170,
      responsive: ['md'],
      render: (_, row) => row.supervisor?.name ?? '—',
    },
    {
      title: 'Tanggal',
      dataIndex: 'scheduled_at',
      key: 'scheduled_at',
      width: 120,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
    },
    {
      title: 'Nilai',
      dataIndex: 'score',
      key: 'score',
      width: 80,
      align: 'right',
      render: (v: number | null) => (v === null ? '—' : <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span>),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (value: SupervisionStatus) => (
        <Tag color={STATUS_COLOR[value]}>{SUPERVISION_STATUS_LABEL[value]}</Tag>
      ),
    },
    {
      title: 'Temuan',
      dataIndex: 'findings',
      key: 'findings',
      responsive: ['lg'],
      render: (v: string | null) => v || '—',
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 100,
      render: (_, row) =>
        canWrite ? (
          <Space size={0}>
            <Tooltip title="Ubah">
              <Button type="text" icon={<EditOutlined />} onClick={() => openEdit(row)} />
            </Tooltip>
            <Popconfirm
              title="Hapus supervisi ini?"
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
          </Space>
        ) : null,
    },
  ]

  return (
    <Card styles={{ body: { padding: 16 } }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <Input
          allowClear
          placeholder="Cari pegawai atau pengawas…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          style={{ flex: '1 1 220px', minWidth: 180 }}
        />
        <Select
          allowClear
          placeholder="Semua status"
          options={STATUS_OPTIONS}
          value={statusFilter}
          onChange={(value) => setStatusFilter(value ?? undefined)}
          style={{ minWidth: 150 }}
        />
        {canWrite && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Jadwalkan Supervisi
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
              description={search || statusFilter ? 'Tidak ada supervisi yang cocok' : 'Belum ada supervisi'}
            />
          }
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.employee?.name ?? '—'}</span>
                <Tag color={STATUS_COLOR[row.status]} style={{ marginInlineEnd: 0 }}>
                  {SUPERVISION_STATUS_LABEL[row.status]}
                </Tag>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {dayjs(row.scheduled_at).format('DD/MM/YYYY')} · pengawas {row.supervisor?.name ?? '—'} · nilai{' '}
                {row.score ?? '—'}
              </div>
            </div>
          )}
        />
      ) : (
        <Table<Supervision>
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
                description={search || statusFilter ? 'Tidak ada supervisi yang cocok' : 'Belum ada supervisi'}
              />
            ),
          }}
        />
      )}

      <AppModal
        title={editing ? 'Ubah Supervisi' : 'Jadwalkan Supervisi'}
        subtitle="Pengawas menilai pembelajaran pegawai; temuan dan tindak lanjut disimpan"
        icon={<PlusOutlined />}
        open={formOpen}
        onCancel={() => setFormOpen(false)}
        onOk={() => void submit()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" initialValues={{ status: 'planned' }}>
          <Form.Item name="employee_id" label="Pegawai dinilai" rules={[{ required: true, message: 'Pilih pegawai' }]}>
            <Select showSearch optionFilterProp="label" options={employeeOptions} />
          </Form.Item>
          <Form.Item name="supervisor_id" label="Pengawas">
            <Select allowClear showSearch optionFilterProp="label" options={employeeOptions} />
          </Form.Item>
          <Form.Item name="scheduled_at" label="Tanggal" rules={[{ required: true, message: 'Pilih tanggal' }]}>
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="score" label="Nilai (0-100)">
            <InputNumber min={0} max={100} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="status" label="Status" rules={[{ required: true }]}>
            <Select options={STATUS_OPTIONS} />
          </Form.Item>
          <Form.Item name="findings" label="Temuan">
            <Input.TextArea rows={3} maxLength={1000} />
          </Form.Item>
          <Form.Item name="follow_up" label="Tindak lanjut">
            <Input.TextArea rows={2} maxLength={1000} />
          </Form.Item>
        </Form>
      </AppModal>
    </Card>
  )
}
