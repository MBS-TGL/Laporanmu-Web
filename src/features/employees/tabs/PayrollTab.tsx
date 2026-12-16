import { useMemo, useState } from 'react'
import {
  App,
  Alert,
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
import { DeleteOutlined, LockOutlined, PlusOutlined, PrinterOutlined, UnlockOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList } from '../../../shared/components/CardList'
import { useRbac } from '../../../shared/rbac/useRbac'
import { printPayslips } from '../payslip'
import { useRkasItems } from '../../finance/extras'
import {
  useCreatePayrollItem,
  useCreatePayrollRun,
  useDeletePayrollItem,
  useEmployeesBrief,
  usePayrollItems,
  usePayrollRuns,
  useSetPayrollRunStatus,
} from '../hooks'
import type { PayrollItem, PayrollRun } from '../types'

const rupiah = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value)

const net = (row: PayrollItem) =>
  Number(row.base_amount ?? 0) + Number(row.allowances ?? 0) - Number(row.deductions ?? 0)

const periodLabel = (run: PayrollRun) =>
  run.period_end
    ? `${dayjs(run.period_start).format('DD MMM YYYY')} – ${dayjs(run.period_end).format('DD MMM YYYY')}`
    : dayjs(run.period_start).format('MMMM YYYY')

/** Payroll: periode (run) dengan finalisasi, dan komponen gaji di dalamnya. */
export function PayrollTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { can } = useRbac()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const canWrite = can('payroll:create') || can('payroll:update')
  const canFinalize = can('payroll:update')

  const runsQuery = usePayrollRuns()
  const itemsQuery = usePayrollItems()
  const employeesQuery = useEmployeesBrief()
  const createItem = useCreatePayrollItem()
  const deleteItem = useDeletePayrollItem()
  const createRun = useCreatePayrollRun()
  const setRunStatus = useSetPayrollRunStatus()

  const [selectedRunId, setSelectedRunId] = useState<string | undefined>()
  const [itemOpen, setItemOpen] = useState(false)
  const [runOpen, setRunOpen] = useState(false)
  const [itemForm] = Form.useForm<{
    employee_id: string
    base_amount: number
    allowances: number
    deductions: number
    note?: string
  }>()
  const [runForm] = Form.useForm<{
    period_start: Dayjs
    period_end?: Dayjs
    note?: string
    rkas_item_id?: string
  }>()
  const rkasQuery = useRkasItems()

  const runs = useMemo(() => runsQuery.data ?? [], [runsQuery.data])
  const selectedRun = useMemo(
    () => runs.find((run) => run.id === selectedRunId) ?? runs[0],
    [runs, selectedRunId],
  )

  const rows = useMemo(
    () => (itemsQuery.data ?? []).filter((row) => row.run_id === selectedRun?.id),
    [itemsQuery.data, selectedRun],
  )

  const totalNet = useMemo(() => rows.reduce((sum, row) => sum + net(row), 0), [rows])

  const employeeOptions = useMemo(
    () => (employeesQuery.data ?? []).map((item) => ({ value: item.id, label: item.name })),
    [employeesQuery.data],
  )

  const runOptions = runs.map((run) => ({
    value: run.id,
    label: `${periodLabel(run)}${run.status === 'final' ? ' · final' : ''}`,
  }))

  const isLocked = selectedRun?.status === 'final'

  const handlePrint = (items: PayrollItem[]) => {
    if (!selectedRun) return
    try {
      printPayslips(items, selectedRun)
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal mencetak slip')
    }
  }

  const columns: TableColumnsType<PayrollItem> = [
    { title: 'Pegawai', key: 'employee', render: (_, row) => row.employee?.name ?? '—' },
    {
      title: 'Gaji pokok',
      dataIndex: 'base_amount',
      key: 'base_amount',
      width: 140,
      align: 'right',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{rupiah(v)}</span>,
    },
    {
      title: 'Tunjangan',
      dataIndex: 'allowances',
      key: 'allowances',
      width: 130,
      align: 'right',
      responsive: ['lg'],
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{rupiah(v)}</span>,
    },
    {
      title: 'Potongan',
      dataIndex: 'deductions',
      key: 'deductions',
      width: 130,
      align: 'right',
      responsive: ['lg'],
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{rupiah(v)}</span>,
    },
    {
      title: 'Bersih',
      key: 'net',
      width: 150,
      align: 'right',
      render: (_, row) => (
        <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{rupiah(net(row))}</span>
      ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 110,
      render: (_, row) => (
        <Space size={0}>
          <Tooltip title="Cetak slip">
            <Button type="text" icon={<PrinterOutlined />} onClick={() => handlePrint([row])} />
          </Tooltip>
          {canWrite && !isLocked && (
            <Popconfirm
              title="Hapus komponen gaji ini?"
              onConfirm={() =>
                deleteItem.mutate(row.id, {
                  onSuccess: () => message.success('Dihapus'),
                  onError: (err: Error) => message.error(err.message || 'Gagal menghapus'),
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

  const submitItem = async () => {
    if (!selectedRun) return
    const values = await itemForm.validateFields()
    createItem.mutate(
      {
        employee_id: values.employee_id,
        run_id: selectedRun.id,
        period_start: selectedRun.period_start,
        base_amount: values.base_amount,
        allowances: values.allowances,
        deductions: values.deductions,
        note: values.note,
      },
      {
        onSuccess: () => {
          message.success('Komponen gaji dicatat')
          setItemOpen(false)
          itemForm.resetFields()
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menyimpan'),
      },
    )
  }

  const submitRun = async () => {
    const values = await runForm.validateFields()
    createRun.mutate(
      {
        period_start: values.period_start.format('YYYY-MM-DD'),
        period_end: values.period_end?.format('YYYY-MM-DD'),
        note: values.note,
        rkas_item_id: values.rkas_item_id,
      },
      {
        onSuccess: () => {
          message.success('Periode dibuat')
          setRunOpen(false)
          runForm.resetFields()
        },
        onError: (err: Error) => message.error(err.message || 'Gagal membuat periode'),
      },
    )
  }

  const toggleFinal = () => {
    if (!selectedRun) return
    const next = selectedRun.status === 'final' ? 'draft' : 'final'
    setRunStatus.mutate(
      { id: selectedRun.id, status: next },
      {
        onSuccess: () =>
          message.success(next === 'final' ? 'Periode difinalkan' : 'Periode dibuka kembali'),
        onError: (err: Error) => message.error(err.message || 'Gagal mengubah periode'),
      },
    )
  }

  return (
    <Card styles={{ body: { padding: 16 } }}>
      <Space wrap style={{ marginBottom: 12 }}>
        <Select
          placeholder="Pilih periode"
          style={{ minWidth: 240 }}
          options={runOptions}
          value={selectedRun?.id}
          onChange={setSelectedRunId}
          loading={runsQuery.isPending}
        />
        {canWrite && (
          <Button icon={<PlusOutlined />} onClick={() => setRunOpen(true)}>
            Periode Baru
          </Button>
        )}
        {selectedRun && canFinalize && (
          <Popconfirm
            title={
              selectedRun.status === 'final'
                ? 'Buka kembali periode final? Hanya admin/developer yang diizinkan.'
                : 'Finalkan periode ini? Komponen gaji tidak bisa diubah setelahnya.'
            }
            onConfirm={toggleFinal}
            okText="Ya"
            cancelText="Batal"
          >
            <Button
              icon={selectedRun.status === 'final' ? <UnlockOutlined /> : <LockOutlined />}
              loading={setRunStatus.isPending}
            >
              {selectedRun.status === 'final' ? 'Buka Kembali' : 'Finalkan'}
            </Button>
          </Popconfirm>
        )}
        {selectedRun && (
          <Tag color={selectedRun.status === 'final' ? 'green' : 'gold'}>
            {selectedRun.status === 'final' ? 'Final' : 'Draf'}
          </Tag>
        )}
        {selectedRun?.rkas?.label && <Tag color="blue">{selectedRun.rkas.label}</Tag>}
        {canWrite && selectedRun && !isLocked && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setItemOpen(true)}>
            Catat Gaji
          </Button>
        )}
        {selectedRun && rows.length > 0 && (
          <Button icon={<PrinterOutlined />} onClick={() => handlePrint(rows)}>
            Cetak Slip
          </Button>
        )}
      </Space>

      {selectedRun?.status === 'final' && (
        <Alert
          type="success"
          showIcon
          style={{ marginBottom: 12 }}
          message={`Periode ${periodLabel(selectedRun)} sudah final`}
          description="Komponen gaji terkunci. Buka kembali hanya lewat admin atau developer."
        />
      )}

      {!selectedRun ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Belum ada periode penggajian. Buat periode dulu."
        />
      ) : isMobile ? (
        <CardList
          flush
          items={rows}
          loading={itemsQuery.isPending}
          getKey={(row) => row.id}
          pagination={{ pageSize: 10 }}
          emptyText={
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada komponen gaji" />
          }
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.employee?.name ?? '—'}</span>
                <Space size={4}>
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>{rupiah(net(row))}</span>
                  <Button
                    type="text"
                    size="small"
                    icon={<PrinterOutlined />}
                    onClick={() => handlePrint([row])}
                  />
                </Space>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                pokok {rupiah(Number(row.base_amount))} · tunjangan {rupiah(Number(row.allowances))} ·
                potongan {rupiah(Number(row.deductions))}
              </div>
            </div>
          )}
        />
      ) : (
        <Table<PayrollItem>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={rows}
          loading={itemsQuery.isPending}
          scroll={{ x: true }}
          pagination={{ pageSize: 20, showSizeChanger: false }}
          footer={() => (
            <div style={{ textAlign: 'right', fontWeight: 600 }}>
              Total bersih: {rupiah(totalNet)}
            </div>
          )}
          locale={{
            emptyText: (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada komponen gaji" />
            ),
          }}
        />
      )}

      <AppModal
        title="Periode Penggajian Baru"
        subtitle="Satu periode per tanggal mulai. Tidak bisa duplikat."
        icon={<PlusOutlined />}
        open={runOpen}
        onCancel={() => setRunOpen(false)}
        onOk={() => void submitRun()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createRun.isPending}
        destroyOnHidden
      >
        <Form form={runForm} layout="vertical" initialValues={{ period_start: dayjs() }}>
          <Form.Item name="period_start" label="Mulai" rules={[{ required: true }]}>
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="period_end" label="Selesai">
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="rkas_item_id" label="Mata anggaran RKAS">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Tanpa RKAS"
              options={(rkasQuery.data ?? []).map((row) => ({ value: row.id, label: row.label }))}
              loading={rkasQuery.isPending}
            />
          </Form.Item>
          <Form.Item name="note" label="Catatan">
            <Input.TextArea rows={2} maxLength={300} />
          </Form.Item>
        </Form>
      </AppModal>

      <AppModal
        title="Catat Komponen Gaji"
        subtitle={selectedRun ? periodLabel(selectedRun) : undefined}
        icon={<PlusOutlined />}
        open={itemOpen}
        onCancel={() => setItemOpen(false)}
        onOk={() => void submitItem()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createItem.isPending}
        destroyOnHidden
      >
        <Form form={itemForm} layout="vertical" initialValues={{ base_amount: 0, allowances: 0, deductions: 0 }}>
          <Form.Item name="employee_id" label="Pegawai" rules={[{ required: true, message: 'Pilih pegawai' }]}>
            <Select showSearch optionFilterProp="label" options={employeeOptions} />
          </Form.Item>
          <Form.Item name="base_amount" label="Gaji pokok" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="allowances" label="Tunjangan" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="deductions" label="Potongan" rules={[{ required: true }]}>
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
