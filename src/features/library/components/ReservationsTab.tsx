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
  Select,
  Space,
  Table,
  Tag,
  theme,
  type TableColumnsType,
} from 'antd'
import { CheckOutlined, ClockCircleOutlined, DownloadOutlined, PlusOutlined, PrinterOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { downloadCsvRows } from '../../../shared/import/readFile'
import { printTable } from '../../../shared/utils/printTable'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList } from '../../../shared/components/CardList'
import { StudentSelect } from '../../../shared/components/StudentSelect'
import { usePermissions } from '../../../shared/hooks/useProfile'
import {
  RESERVATION_STATUS_LABEL,
  useBookOptions,
  useCreateReservation,
  useReservations,
  useSetReservationStatus,
  type Reservation,
  type ReservationStatus,
} from '../reservations'

const STATUS_COLOR: Record<ReservationStatus, string> = {
  waiting: 'gold',
  ready: 'processing',
  fulfilled: 'green',
  cancelled: 'default',
}

interface FormState {
  book_id: string
  student_id: string
  expires_at?: Dayjs
  note?: string
}

/** Reservasi buku: antrean santri yang menunggu buku tersedia. */
export function ReservationsTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const query = useReservations()
  const booksQuery = useBookOptions()
  const createMutation = useCreateReservation()
  const statusMutation = useSetReservationStatus()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<ReservationStatus | undefined>()
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm<FormState>()

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) => {
      if (statusFilter && row.status !== statusFilter) return false
      return !q
        ? true
        : `${row.books?.title ?? ''} ${row.student?.name ?? ''}`.toLowerCase().includes(q)
    })
  }, [query.data, search, statusFilter])

  const exportRows = () => {
    downloadCsvRows(
      `reservasi-${dayjs().format('YYYYMMDD')}.csv`,
      ['Buku', 'Santri', 'Kelas', 'Direservasi', 'Kedaluwarsa', 'Status'],
      rows.map((row) => [
        row.books?.title ?? '',
        row.student?.name ?? '',
        row.student?.classes?.name ?? '',
        dayjs(row.reserved_at).format('YYYY-MM-DD'),
        row.expires_at ? dayjs(row.expires_at).format('YYYY-MM-DD') : '',
        RESERVATION_STATUS_LABEL[row.status],
      ]),
    )
  }

  const printRows = () => {
    try {
      printTable(
        'Rekap Reservasi Buku',
        `${rows.length} reservasi`,
        [
          { label: 'Buku' },
          { label: 'Santri' },
          { label: 'Kelas' },
          { label: 'Direservasi' },
          { label: 'Status' },
        ],
        rows.map((row) => [
          row.books?.title ?? '',
          row.student?.name ?? '',
          row.student?.classes?.name ?? '',
          dayjs(row.reserved_at).format('DD/MM/YYYY'),
          RESERVATION_STATUS_LABEL[row.status],
        ]),
      )
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal mencetak')
    }
  }

  const bookOptions = useMemo(
    () => (booksQuery.data ?? []).map((b) => ({ value: b.id, label: b.title })),
    [booksQuery.data],
  )

  const submit = async () => {
    const values = await form.validateFields()
    createMutation.mutate(
      {
        book_id: values.book_id,
        student_id: values.student_id,
        expires_at: values.expires_at?.format('YYYY-MM-DD'),
        note: values.note,
      },
      {
        onSuccess: () => {
          message.success('Reservasi dicatat')
          setOpen(false)
          form.resetFields()
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menyimpan reservasi'),
      },
    )
  }

  const changeStatus = (id: string, status: ReservationStatus) => {
    statusMutation.mutate(
      { id, status },
      {
        onSuccess: () => message.success(`Status: ${RESERVATION_STATUS_LABEL[status]}`),
        onError: (err: Error) => message.error(err.message || 'Gagal mengubah status'),
      },
    )
  }

  const actions = (row: Reservation) => (
    <Space size={0}>
      {canWrite && row.status === 'waiting' && (
        <Button size="small" icon={<ClockCircleOutlined />} onClick={() => changeStatus(row.id, 'ready')}>
          Siap
        </Button>
      )}
      {canWrite && row.status === 'ready' && (
        <Button size="small" icon={<CheckOutlined />} onClick={() => changeStatus(row.id, 'fulfilled')}>
          Dipinjam
        </Button>
      )}
      {canWrite && row.status !== 'cancelled' && (
        <Button size="small" type="text" danger onClick={() => changeStatus(row.id, 'cancelled')}>
          Batalkan
        </Button>
      )}
    </Space>
  )

  const columns: TableColumnsType<Reservation> = [
    { title: 'Buku', key: 'book', render: (_, row) => row.books?.title ?? '—' },
    { title: 'Santri', key: 'student', render: (_, row) => row.student?.name ?? '—' },
    {
      title: 'Kelas',
      key: 'class',
      width: 120,
      render: (_, row) => row.student?.classes?.name ?? '—',
    },
    {
      title: 'Direservasi',
      dataIndex: 'reserved_at',
      key: 'reserved_at',
      width: 120,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
    },
    {
      title: 'Kedaluwarsa',
      dataIndex: 'expires_at',
      key: 'expires_at',
      width: 120,
      render: (v: string | null) => (v ? dayjs(v).format('DD/MM/YYYY') : '—'),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (v: ReservationStatus) => (
        <Tag color={STATUS_COLOR[v]}>{RESERVATION_STATUS_LABEL[v]}</Tag>
      ),
    },
    { title: 'Aksi', key: 'actions', width: 210, render: (_, row) => actions(row) },
  ]

  return (
    <Card styles={{ body: { padding: 16 } }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <Input
          allowClear
          placeholder="Cari buku atau santri…"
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
          options={(Object.keys(RESERVATION_STATUS_LABEL) as ReservationStatus[]).map((key) => ({
            value: key,
            label: RESERVATION_STATUS_LABEL[key],
          }))}
        />
        <Button icon={<DownloadOutlined />} onClick={exportRows} disabled={rows.length === 0}>
          Ekspor
        </Button>
        <Button icon={<PrinterOutlined />} onClick={printRows} disabled={rows.length === 0}>
          Cetak
        </Button>
        {canWrite && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            Reservasi Baru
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
          emptyText={<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada reservasi" />}
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 6, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.books?.title ?? '—'}</span>
                <Tag color={STATUS_COLOR[row.status]} style={{ marginInlineEnd: 0 }}>
                  {RESERVATION_STATUS_LABEL[row.status]}
                </Tag>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {row.student?.name ?? '—'} · {dayjs(row.reserved_at).format('DD/MM/YYYY')}
              </div>
              {actions(row)}
            </div>
          )}
        />
      ) : (
        <Table<Reservation>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={rows}
          loading={query.isPending}
          scroll={{ x: true }}
          pagination={{ pageSize: 15, showSizeChanger: false }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada reservasi" /> }}
        />
      )}

      <AppModal
        title="Reservasi Buku"
        subtitle="Antrean santri yang menunggu buku tersedia"
        icon={<PlusOutlined />}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item name="book_id" label="Buku" rules={[{ required: true, message: 'Pilih buku' }]}>
            <Select
              showSearch
              optionFilterProp="label"
              options={bookOptions}
              loading={booksQuery.isPending}
            />
          </Form.Item>
          <Form.Item name="student_id" label="Santri" rules={[{ required: true, message: 'Pilih santri' }]}>
            <StudentSelect />
          </Form.Item>
          <Form.Item name="expires_at" label="Berlaku sampai">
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
