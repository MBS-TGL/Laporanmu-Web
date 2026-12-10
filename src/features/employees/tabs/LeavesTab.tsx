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
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  theme,
  type TableColumnsType,
} from 'antd'
import { CheckOutlined, CloseOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList } from '../../../shared/components/CardList'
import { usePermissions, useProfile } from '../../../shared/hooks/useProfile'
import {
  useCreateStaffLeave,
  useDeleteStaffLeave,
  useEmployeesBrief,
  useSetStaffLeaveStatus,
  useStaffLeaves,
} from '../hooks'
import {
  LEAVE_KIND_LABEL,
  LEAVE_STATUS_LABEL,
  type LeaveKind,
  type LeaveStatus,
  type StaffLeave,
} from '../types'

const STATUS_COLOR: Record<LeaveStatus, string> = {
  pending: 'gold',
  approved: 'green',
  rejected: 'red',
  cancelled: 'default',
}

const KIND_OPTIONS = (Object.keys(LEAVE_KIND_LABEL) as LeaveKind[]).map((kind) => ({
  value: kind,
  label: LEAVE_KIND_LABEL[kind],
}))

const STATUS_OPTIONS = (Object.keys(LEAVE_STATUS_LABEL) as LeaveStatus[]).map((status) => ({
  value: status,
  label: LEAVE_STATUS_LABEL[status],
}))

interface LeaveFormState {
  employee_id: string
  kind: LeaveKind
  range: [Dayjs, Dayjs]
  reason?: string
}

/**
 * Cuti & Izin pegawai. Data di `staff_leaves` (0130); persetujuan mengubah
 * status, bukan menghapus, supaya jejak keputusan tetap ada.
 */
export function LeavesTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { profile } = useProfile()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const query = useStaffLeaves()
  const employeesQuery = useEmployeesBrief()
  const createMutation = useCreateStaffLeave()
  const statusMutation = useSetStaffLeaveStatus()
  const deleteMutation = useDeleteStaffLeave()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<LeaveStatus | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [form] = Form.useForm<LeaveFormState>()

  const employeeOptions = useMemo(
    () => (employeesQuery.data ?? []).map((item) => ({ value: item.id, label: item.name })),
    [employeesQuery.data],
  )

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) => {
      if (statusFilter && row.status !== statusFilter) return false
      if (!q) return true
      return `${row.employee?.name ?? ''} ${row.reason ?? ''} ${LEAVE_KIND_LABEL[row.kind]}`
        .toLowerCase()
        .includes(q)
    })
  }, [query.data, search, statusFilter])

  const decide = (row: StaffLeave, status: LeaveStatus) => {
    statusMutation.mutate(
      { id: row.id, status, decidedBy: profile?.id ?? null },
      { onSuccess: () => message.success(`Pengajuan ${LEAVE_STATUS_LABEL[status].toLowerCase()}`) },
    )
  }

  const submit = async () => {
    const values = await form.validateFields()
    createMutation.mutate(
      {
        employee_id: values.employee_id,
        kind: values.kind,
        start_date: values.range[0].format('YYYY-MM-DD'),
        end_date: values.range[1].format('YYYY-MM-DD'),
        reason: values.reason,
      },
      {
        onSuccess: () => {
          message.success('Pengajuan cuti dicatat')
          setFormOpen(false)
          form.resetFields()
        },
      },
    )
  }

  const columns: TableColumnsType<StaffLeave> = [
    { title: 'Pegawai', key: 'employee', render: (_, row) => row.employee?.name ?? '—' },
    {
      title: 'Jenis',
      dataIndex: 'kind',
      key: 'kind',
      width: 110,
      render: (value: LeaveKind) => LEAVE_KIND_LABEL[value],
    },
    {
      title: 'Mulai',
      dataIndex: 'start_date',
      key: 'start_date',
      width: 120,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
    },
    {
      title: 'Selesai',
      dataIndex: 'end_date',
      key: 'end_date',
      width: 120,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (value: LeaveStatus) => <Tag color={STATUS_COLOR[value]}>{LEAVE_STATUS_LABEL[value]}</Tag>,
    },
    {
      title: 'Alasan',
      dataIndex: 'reason',
      key: 'reason',
      responsive: ['lg'],
      render: (v: string | null) => v || '—',
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 130,
      render: (_, row) => (
        <Space size={0}>
          {canWrite && row.status === 'pending' && (
            <>
              <Tooltip title="Setujui">
                <Button
                  type="text"
                  icon={<CheckOutlined style={{ color: token.colorSuccess }} />}
                  onClick={() => decide(row, 'approved')}
                />
              </Tooltip>
              <Tooltip title="Tolak">
                <Button
                  type="text"
                  danger
                  icon={<CloseOutlined />}
                  onClick={() => decide(row, 'rejected')}
                />
              </Tooltip>
            </>
          )}
          {canWrite && (
            <Popconfirm
              title="Hapus pengajuan ini?"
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
          placeholder="Cari pegawai atau alasan…"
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
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormOpen(true)}>
            Ajukan Cuti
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
              description={search || statusFilter ? 'Tidak ada pengajuan yang cocok' : 'Belum ada pengajuan cuti'}
            />
          }
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.employee?.name ?? '—'}</span>
                <Tag color={STATUS_COLOR[row.status]} style={{ marginInlineEnd: 0 }}>
                  {LEAVE_STATUS_LABEL[row.status]}
                </Tag>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {LEAVE_KIND_LABEL[row.kind]} · {dayjs(row.start_date).format('DD/MM/YYYY')} –{' '}
                {dayjs(row.end_date).format('DD/MM/YYYY')}
              </div>
              {row.reason && <div style={{ fontSize: 12.5 }}>{row.reason}</div>}
            </div>
          )}
        />
      ) : (
        <Table<StaffLeave>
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
                description={search || statusFilter ? 'Tidak ada pengajuan yang cocok' : 'Belum ada pengajuan cuti'}
              />
            ),
          }}
        />
      )}

      <AppModal
        title="Ajukan Cuti / Izin"
        subtitle="Tanggal mulai dan selesai menentukan tahun ajaran arsip"
        icon={<PlusOutlined />}
        open={formOpen}
        onCancel={() => setFormOpen(false)}
        onOk={() => void submit()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" initialValues={{ kind: 'cuti' }}>
          <Form.Item name="employee_id" label="Pegawai" rules={[{ required: true, message: 'Pilih pegawai' }]}>
            <Select showSearch optionFilterProp="label" options={employeeOptions} placeholder="Pilih pegawai" />
          </Form.Item>
          <Form.Item name="kind" label="Jenis" rules={[{ required: true }]}>
            <Select options={KIND_OPTIONS} />
          </Form.Item>
          <Form.Item name="range" label="Tanggal" rules={[{ required: true, message: 'Pilih rentang tanggal' }]}>
            <DatePicker.RangePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="reason" label="Alasan">
            <Input.TextArea rows={3} maxLength={500} />
          </Form.Item>
        </Form>
      </AppModal>
    </Card>
  )
}
