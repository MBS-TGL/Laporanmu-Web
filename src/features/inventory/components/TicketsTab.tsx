import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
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
import dayjs from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList } from '../../../shared/components/CardList'
import { usePermissions } from '../../../shared/hooks/useProfile'
import {
  useAssetTickets,
  useCreateAssetTicket,
  useDeleteAssetTicket,
  useItems,
  useSetAssetTicketStatus,
} from '../hooks'
import {
  TICKET_PRIORITY_LABEL,
  TICKET_STATUS_LABEL,
  type AssetTicket,
  type AssetTicketPriority,
  type AssetTicketStatus,
} from '../types'

const PRIORITY_COLOR: Record<AssetTicketPriority, string> = {
  low: 'default',
  normal: 'blue',
  high: 'orange',
  urgent: 'red',
}

const STATUS_COLOR: Record<AssetTicketStatus, string> = {
  open: 'gold',
  in_progress: 'processing',
  resolved: 'green',
  rejected: 'default',
}

const PRIORITY_OPTIONS = (Object.keys(TICKET_PRIORITY_LABEL) as AssetTicketPriority[]).map((p) => ({
  value: p,
  label: TICKET_PRIORITY_LABEL[p],
}))

const STATUS_OPTIONS = (Object.keys(TICKET_STATUS_LABEL) as AssetTicketStatus[]).map((s) => ({
  value: s,
  label: TICKET_STATUS_LABEL[s],
}))

/** Tiket kerusakan aset: antrean perbaikan, bukan riwayat mutasi stok. */
export function TicketsTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const query = useAssetTickets()
  const itemsQuery = useItems()
  const createMutation = useCreateAssetTicket()
  const statusMutation = useSetAssetTicketStatus()
  const deleteMutation = useDeleteAssetTicket()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<AssetTicketStatus | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [form] = Form.useForm<{ item_id?: string; title: string; priority: AssetTicketPriority; description?: string }>()

  const itemOptions = useMemo(
    () => (itemsQuery.data ?? []).map((item) => ({ value: item.id, label: item.name })),
    [itemsQuery.data],
  )

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) => {
      if (statusFilter && row.status !== statusFilter) return false
      if (!q) return true
      return `${row.title} ${row.items?.name ?? ''}`.toLowerCase().includes(q)
    })
  }, [query.data, search, statusFilter])

  const submit = async () => {
    const values = await form.validateFields()
    createMutation.mutate(values, {
      onSuccess: () => {
        message.success('Tiket dicatat')
        setFormOpen(false)
        form.resetFields()
      },
    })
  }

  const columns: TableColumnsType<AssetTicket> = [
    { title: 'Keluhan', dataIndex: 'title', key: 'title' },
    {
      title: 'Barang',
      key: 'item',
      width: 170,
      responsive: ['md'],
      render: (_, row) => row.items?.name ?? '—',
    },
    {
      title: 'Prioritas',
      dataIndex: 'priority',
      key: 'priority',
      width: 110,
      render: (v: AssetTicketPriority) => <Tag color={PRIORITY_COLOR[v]}>{TICKET_PRIORITY_LABEL[v]}</Tag>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (v: AssetTicketStatus) => <Tag color={STATUS_COLOR[v]}>{TICKET_STATUS_LABEL[v]}</Tag>,
    },
    {
      title: 'Dilaporkan',
      dataIndex: 'reported_at',
      key: 'reported_at',
      width: 120,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 150,
      render: (_, row) => (
        <Space size={0}>
          {canWrite && row.status === 'open' && (
            <Tooltip title="Mulai dikerjakan">
              <Button
                type="text"
                icon={<CheckOutlined style={{ color: token.colorPrimary }} />}
                onClick={() => statusMutation.mutate({ id: row.id, status: 'in_progress' })}
              />
            </Tooltip>
          )}
          {canWrite && row.status !== 'resolved' && (
            <Tooltip title="Tandai selesai">
              <Button
                type="text"
                icon={<CheckOutlined style={{ color: token.colorSuccess }} />}
                onClick={() => statusMutation.mutate({ id: row.id, status: 'resolved' })}
              />
            </Tooltip>
          )}
          {canWrite && row.status !== 'rejected' && (
            <Tooltip title="Tolak">
              <Button
                type="text"
                icon={<CloseOutlined />}
                onClick={() => statusMutation.mutate({ id: row.id, status: 'rejected' })}
              />
            </Tooltip>
          )}
          {canWrite && (
            <Popconfirm
              title="Hapus tiket ini?"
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
          placeholder="Cari keluhan atau barang…"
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
            Laporkan Kerusakan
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
              description={search || statusFilter ? 'Tidak ada tiket yang cocok' : 'Belum ada tiket kerusakan'}
            />
          }
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.title}</span>
                <Tag color={STATUS_COLOR[row.status]} style={{ marginInlineEnd: 0 }}>
                  {TICKET_STATUS_LABEL[row.status]}
                </Tag>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {row.items?.name ?? 'Tanpa barang'} · {TICKET_PRIORITY_LABEL[row.priority]} ·{' '}
                {dayjs(row.reported_at).format('DD/MM/YYYY')}
              </div>
            </div>
          )}
        />
      ) : (
        <Table<AssetTicket>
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
                description={search || statusFilter ? 'Tidak ada tiket yang cocok' : 'Belum ada tiket kerusakan'}
              />
            ),
          }}
        />
      )}

      <AppModal
        title="Laporkan Kerusakan"
        subtitle="Catat barang rusak agar masuk antrean perbaikan"
        icon={<PlusOutlined />}
        open={formOpen}
        onCancel={() => setFormOpen(false)}
        onOk={() => void submit()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" initialValues={{ priority: 'normal' }}>
          <Form.Item name="title" label="Keluhan" rules={[{ required: true, message: 'Isi keluhan' }]}>
            <Input maxLength={160} placeholder="Contoh: Proyektor kelas VII rusak" />
          </Form.Item>
          <Form.Item name="item_id" label="Barang">
            <Select allowClear showSearch optionFilterProp="label" options={itemOptions} />
          </Form.Item>
          <Form.Item name="priority" label="Prioritas" rules={[{ required: true }]}>
            <Select options={PRIORITY_OPTIONS} />
          </Form.Item>
          <Form.Item name="description" label="Keterangan">
            <Input.TextArea rows={3} maxLength={1000} />
          </Form.Item>
        </Form>
      </AppModal>
    </Card>
  )
}
