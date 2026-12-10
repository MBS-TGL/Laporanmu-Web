import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  Drawer,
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
import {
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EyeOutlined,
  PlusOutlined,
  SendOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { PageHeader } from '../../shared/components/PageHeader'
import { AppModal } from '../../shared/components/AppModal'
import { CardList } from '../../shared/components/CardList'
import { usePermissions } from '../../shared/hooks/useProfile'
import { useRbac } from '../../shared/rbac/useRbac'
import {
  useAddHelpdeskComment,
  useAssignHelpdeskTicket,
  useCreateHelpdeskTicket,
  useDeleteHelpdeskComment,
  useDeleteHelpdeskTicket,
  useHelpdeskComments,
  useHelpdeskTickets,
  useSetHelpdeskStatus,
  useStaffOptions,
} from './hooks'
import {
  HELPDESK_CATEGORY_LABEL,
  HELPDESK_PRIORITY_LABEL,
  HELPDESK_STATUS_LABEL,
  type HelpdeskCategory,
  type HelpdeskPriority,
  type HelpdeskStatus,
  type HelpdeskTicket,
} from './types'

const STATUS_COLOR: Record<HelpdeskStatus, string> = {
  open: 'gold',
  in_progress: 'processing',
  resolved: 'green',
  closed: 'default',
}

const PRIORITY_COLOR: Record<HelpdeskPriority, string> = {
  low: 'default',
  normal: 'blue',
  high: 'orange',
  urgent: 'red',
}

const CATEGORY_OPTIONS = (Object.keys(HELPDESK_CATEGORY_LABEL) as HelpdeskCategory[]).map((c) => ({
  value: c,
  label: HELPDESK_CATEGORY_LABEL[c],
}))
const PRIORITY_OPTIONS = (Object.keys(HELPDESK_PRIORITY_LABEL) as HelpdeskPriority[]).map((p) => ({
  value: p,
  label: HELPDESK_PRIORITY_LABEL[p],
}))
const STATUS_OPTIONS = (Object.keys(HELPDESK_STATUS_LABEL) as HelpdeskStatus[]).map((s) => ({
  value: s,
  label: HELPDESK_STATUS_LABEL[s],
}))

/** Helpdesk staf: satu antrean untuk gangguan, permintaan, dan tindak lanjut. */
export function HelpdeskPage() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const { can } = useRbac()
  const canModerate = can('helpdesk:update')
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const query = useHelpdeskTickets()
  const createMutation = useCreateHelpdeskTicket()
  const statusMutation = useSetHelpdeskStatus()
  const deleteMutation = useDeleteHelpdeskTicket()
  const staffQuery = useStaffOptions()
  const assignMutation = useAssignHelpdeskTicket()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<HelpdeskStatus | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [selected, setSelected] = useState<HelpdeskTicket | null>(null)
  const [comment, setComment] = useState('')
  const commentsQuery = useHelpdeskComments(selected?.id ?? null)
  const addComment = useAddHelpdeskComment(selected?.id ?? null)
  const deleteComment = useDeleteHelpdeskComment(selected?.id ?? null)
  const [form] = Form.useForm<{ title: string; description?: string; category: HelpdeskCategory; priority: HelpdeskPriority }>()

  const staffOptions = useMemo(
    () => (staffQuery.data ?? []).map((s) => ({ value: s.id, label: `${s.name} · ${s.role}` })),
    [staffQuery.data],
  )

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) => {
      if (statusFilter && row.status !== statusFilter) return false
      if (!q) return true
      return `${row.title} ${row.description ?? ''}`.toLowerCase().includes(q)
    })
  }, [query.data, search, statusFilter])

  const submit = async () => {
    const values = await form.validateFields()
    createMutation.mutate(values, {
      onSuccess: () => {
        message.success('Tiket dibuat')
        setFormOpen(false)
        form.resetFields()
      },
    })
  }

  const columns: TableColumnsType<HelpdeskTicket> = [
    { title: 'Judul', dataIndex: 'title', key: 'title' },
    {
      title: 'Kategori',
      dataIndex: 'category',
      key: 'category',
      width: 120,
      render: (v: HelpdeskCategory) => HELPDESK_CATEGORY_LABEL[v],
    },
    {
      title: 'Prioritas',
      dataIndex: 'priority',
      key: 'priority',
      width: 110,
      render: (v: HelpdeskPriority) => <Tag color={PRIORITY_COLOR[v]}>{HELPDESK_PRIORITY_LABEL[v]}</Tag>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (v: HelpdeskStatus) => <Tag color={STATUS_COLOR[v]}>{HELPDESK_STATUS_LABEL[v]}</Tag>,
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
          <Tooltip title="Buka detail">
            <Button type="text" icon={<EyeOutlined />} onClick={() => setSelected(row)} />
          </Tooltip>
          {canWrite && row.status === 'open' && (
            <Tooltip title="Mulai kerjakan">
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
          {canWrite && row.status !== 'closed' && (
            <Tooltip title="Tutup">
              <Button
                type="text"
                icon={<CloseOutlined />}
                onClick={() => statusMutation.mutate({ id: row.id, status: 'closed' })}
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
    <div>
      <PageHeader
        title="Helpdesk"
        subtitle="Tiket bantuan, permintaan, dan tindak lanjutnya"
        extra={
          canWrite ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormOpen(true)}>
              Buat Tiket
            </Button>
          ) : undefined
        }
      />

      <Card styles={{ body: { padding: 16 } }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <Input
            allowClear
            placeholder="Cari judul atau keterangan…"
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
                description={search || statusFilter ? 'Tidak ada tiket yang cocok' : 'Belum ada tiket'}
              />
            }
            renderRow={(row) => (
              <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontWeight: 600 }}>{row.title}</span>
                  <Tag color={STATUS_COLOR[row.status]} style={{ marginInlineEnd: 0 }}>
                    {HELPDESK_STATUS_LABEL[row.status]}
                  </Tag>
                </div>
                <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                  {HELPDESK_CATEGORY_LABEL[row.category]} · {HELPDESK_PRIORITY_LABEL[row.priority]} ·{' '}
                  {dayjs(row.reported_at).format('DD/MM/YYYY')}
                </div>
                <Button size="small" icon={<EyeOutlined />} onClick={() => setSelected(row)}>
                  Detail
                </Button>
              </div>
            )}
          />
        ) : (
          <Table<HelpdeskTicket>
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
                  description={search || statusFilter ? 'Tidak ada tiket yang cocok' : 'Belum ada tiket'}
                />
              ),
            }}
          />
        )}
      </Card>

      <Drawer
        title={selected?.title ?? 'Detail Tiket'}
        open={selected !== null}
        onClose={() => {
          setSelected(null)
          setComment('')
        }}
        width={isMobile ? '100%' : 520}
        destroyOnHidden
      >
        {selected && (
          <div style={{ display: 'grid', gap: 18 }}>
            <Space wrap>
              <Tag color={STATUS_COLOR[selected.status]}>{HELPDESK_STATUS_LABEL[selected.status]}</Tag>
              <Tag color={PRIORITY_COLOR[selected.priority]}>
                {HELPDESK_PRIORITY_LABEL[selected.priority]}
              </Tag>
              <Tag>{HELPDESK_CATEGORY_LABEL[selected.category]}</Tag>
            </Space>

            <div>
              <div style={{ fontSize: 12, color: token.colorTextSecondary, marginBottom: 6 }}>
                Dilaporkan {dayjs(selected.reported_at).format('DD/MM/YYYY')} ·{' '}
                {selected.requester?.name ?? 'Staf'}
              </div>
              <div style={{ whiteSpace: 'pre-wrap' }}>
                {selected.description || 'Tidak ada keterangan.'}
              </div>
            </div>

            <div>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>Ditugaskan ke</div>
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: '100%' }}
                placeholder="Belum ditugaskan"
                value={selected.assignee?.id}
                options={staffOptions}
                loading={staffQuery.isPending}
                onChange={(value: string | undefined) =>
                  assignMutation.mutate(
                    { id: selected.id, profileId: value ?? null },
                    {
                      onSuccess: () => {
                        const staff = (staffQuery.data ?? []).find((s) => s.id === value)
                        setSelected({
                          ...selected,
                          assignee: staff ? { id: staff.id, name: staff.name } : null,
                        })
                        message.success(value ? 'Tiket ditugaskan' : 'Penugasan dilepas')
                      },
                      onError: (err: Error) => message.error(err.message || 'Gagal menugaskan'),
                    },
                  )
                }
              />
            </div>

            <div>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>Komentar</div>
              {(commentsQuery.data ?? []).length === 0 ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Belum ada komentar"
                  style={{ margin: '12px 0' }}
                />
              ) : (
                (commentsQuery.data ?? []).map((item) => (
                  <div
                    key={item.id}
                    style={{
                      padding: '10px 0',
                      borderTop: `1px solid ${token.colorBorderSecondary}`,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 8,
                        fontSize: 12,
                        color: token.colorTextSecondary,
                      }}
                    >
                      <span>
                        {item.author?.name ?? 'Staf'} ·{' '}
                        {dayjs(item.created_at).format('DD/MM/YYYY HH:mm')}
                      </span>
                      {canModerate && (
                        <Popconfirm
                          title="Hapus komentar ini?"
                          onConfirm={() =>
                            deleteComment.mutate(item.id, {
                              onSuccess: () => message.success('Komentar dihapus'),
                              onError: (err: Error) =>
                                message.error(err.message || 'Gagal menghapus komentar'),
                            })
                          }
                          okText="Hapus"
                          cancelText="Batal"
                        >
                          <Button
                            type="text"
                            size="small"
                            danger
                            icon={<DeleteOutlined />}
                            aria-label="Hapus komentar"
                          />
                        </Popconfirm>
                      )}
                    </div>
                    <div style={{ whiteSpace: 'pre-wrap' }}>{item.body}</div>
                  </div>
                ))
              )}

              <Input.TextArea
                rows={3}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Tulis balasan…"
                style={{ marginTop: 12 }}
                maxLength={2000}
              />
              <Button
                type="primary"
                icon={<SendOutlined />}
                style={{ marginTop: 8 }}
                loading={addComment.isPending}
                disabled={!comment.trim()}
                onClick={() =>
                  addComment.mutate(comment, {
                    onSuccess: () => {
                      setComment('')
                      message.success('Komentar dikirim')
                    },
                    onError: (err: Error) => message.error(err.message || 'Gagal mengirim komentar'),
                  })
                }
              >
                Kirim
              </Button>
            </div>
          </div>
        )}
      </Drawer>

      <AppModal
        title="Buat Tiket Helpdesk"
        subtitle="Jelaskan kendala atau permintaan agar bisa ditindaklanjuti"
        icon={<PlusOutlined />}
        open={formOpen}
        onCancel={() => setFormOpen(false)}
        onOk={() => void submit()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" initialValues={{ category: 'lainnya', priority: 'normal' }}>
          <Form.Item name="title" label="Judul" rules={[{ required: true, message: 'Isi judul' }]}>
            <Input maxLength={160} />
          </Form.Item>
          <Form.Item name="category" label="Kategori" rules={[{ required: true }]}>
            <Select options={CATEGORY_OPTIONS} />
          </Form.Item>
          <Form.Item name="priority" label="Prioritas" rules={[{ required: true }]}>
            <Select options={PRIORITY_OPTIONS} />
          </Form.Item>
          <Form.Item name="description" label="Keterangan">
            <Input.TextArea rows={4} maxLength={2000} />
          </Form.Item>
        </Form>
      </AppModal>
    </div>
  )
}
