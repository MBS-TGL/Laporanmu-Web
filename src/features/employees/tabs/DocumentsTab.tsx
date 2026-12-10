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
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList } from '../../../shared/components/CardList'
import { usePermissions } from '../../../shared/hooks/useProfile'
import {
  useCreateStaffDocument,
  useDeleteStaffDocument,
  useEmployeesBrief,
  useStaffDocuments,
  useUpdateStaffDocument,
} from '../hooks'
import {
  STAFF_DOCUMENT_KIND_LABEL,
  type StaffDocument,
  type StaffDocumentKind,
} from '../types'

const KIND_OPTIONS = (Object.keys(STAFF_DOCUMENT_KIND_LABEL) as StaffDocumentKind[]).map((kind) => ({
  value: kind,
  label: STAFF_DOCUMENT_KIND_LABEL[kind],
}))

interface DocumentFormState {
  employee_id: string
  kind: StaffDocumentKind
  title: string
  number?: string
  issued_date?: Dayjs
  expiry_date?: Dayjs
  file_url?: string
  note?: string
}

/** Dokumen & Kontrak pegawai (0130): SK, kontrak, sertifikat, dan lainnya. */
export function DocumentsTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const query = useStaffDocuments()
  const employeesQuery = useEmployeesBrief()
  const createMutation = useCreateStaffDocument()
  const updateMutation = useUpdateStaffDocument()
  const deleteMutation = useDeleteStaffDocument()

  const [search, setSearch] = useState('')
  const [kindFilter, setKindFilter] = useState<StaffDocumentKind | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<StaffDocument | null>(null)
  const [form] = Form.useForm<DocumentFormState>()

  const employeeOptions = useMemo(
    () => (employeesQuery.data ?? []).map((item) => ({ value: item.id, label: item.name })),
    [employeesQuery.data],
  )

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) => {
      if (kindFilter && row.kind !== kindFilter) return false
      if (!q) return true
      return `${row.employee?.name ?? ''} ${row.title} ${row.number ?? ''}`.toLowerCase().includes(q)
    })
  }, [query.data, search, kindFilter])

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    setFormOpen(true)
  }

  const openEdit = (row: StaffDocument) => {
    setEditing(row)
    form.setFieldsValue({
      employee_id: row.employee_id,
      kind: row.kind,
      title: row.title,
      number: row.number ?? undefined,
      issued_date: row.issued_date ? dayjs(row.issued_date) : undefined,
      expiry_date: row.expiry_date ? dayjs(row.expiry_date) : undefined,
      file_url: row.file_url ?? undefined,
      note: row.note ?? undefined,
    })
    setFormOpen(true)
  }

  const submit = async () => {
    const values = await form.validateFields()
    const payload = {
      employee_id: values.employee_id,
      kind: values.kind,
      title: values.title,
      number: values.number,
      issued_date: values.issued_date ? values.issued_date.format('YYYY-MM-DD') : undefined,
      expiry_date: values.expiry_date ? values.expiry_date.format('YYYY-MM-DD') : undefined,
      file_url: values.file_url,
      note: values.note,
    }
    const options = {
      onSuccess: () => {
        message.success(editing ? 'Dokumen diperbarui' : 'Dokumen ditambahkan')
        setFormOpen(false)
        form.resetFields()
      },
    }
    if (editing) updateMutation.mutate({ id: editing.id, values: payload }, options)
    else createMutation.mutate(payload, options)
  }

  const expiryTag = (row: StaffDocument) => {
    if (!row.expiry_date) return <span style={{ color: token.colorTextTertiary }}>—</span>
    const days = dayjs(row.expiry_date).diff(dayjs(), 'day')
    const label = dayjs(row.expiry_date).format('DD/MM/YYYY')
    if (days < 0) return <Tag color="red">{label} · lewat</Tag>
    if (days <= 30) return <Tag color="gold">{label} · {days} hari</Tag>
    return <span>{label}</span>
  }

  const columns: TableColumnsType<StaffDocument> = [
    { title: 'Pegawai', key: 'employee', render: (_, row) => row.employee?.name ?? '—' },
    {
      title: 'Jenis',
      dataIndex: 'kind',
      key: 'kind',
      width: 110,
      render: (value: StaffDocumentKind) => STAFF_DOCUMENT_KIND_LABEL[value],
    },
    { title: 'Judul', dataIndex: 'title', key: 'title' },
    {
      title: 'Nomor',
      dataIndex: 'number',
      key: 'number',
      width: 150,
      responsive: ['lg'],
      render: (v: string | null) => v || '—',
    },
    {
      title: 'Terbit',
      dataIndex: 'issued_date',
      key: 'issued_date',
      width: 120,
      render: (v: string | null) => (v ? dayjs(v).format('DD/MM/YYYY') : '—'),
    },
    {
      title: 'Kedaluwarsa',
      key: 'expiry_date',
      width: 170,
      render: (_, row) => expiryTag(row),
    },
    {
      title: 'Berkas',
      dataIndex: 'file_url',
      key: 'file_url',
      width: 90,
      render: (v: string | null) =>
        v ? (
          <a href={v} target="_blank" rel="noreferrer">
            Buka
          </a>
        ) : (
          '—'
        ),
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
              title="Hapus dokumen ini?"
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
          placeholder="Cari pegawai, judul, atau nomor…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          style={{ flex: '1 1 220px', minWidth: 180 }}
        />
        <Select
          allowClear
          placeholder="Semua jenis"
          options={KIND_OPTIONS}
          value={kindFilter}
          onChange={(value) => setKindFilter(value ?? undefined)}
          style={{ minWidth: 150 }}
        />
        {canWrite && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Tambah Dokumen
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
              description={search || kindFilter ? 'Tidak ada dokumen yang cocok' : 'Belum ada dokumen'}
            />
          }
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.title}</span>
                <Tag style={{ marginInlineEnd: 0 }}>{STAFF_DOCUMENT_KIND_LABEL[row.kind]}</Tag>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {row.employee?.name ?? '—'} · {row.issued_date ? dayjs(row.issued_date).format('DD/MM/YYYY') : '—'}
              </div>
              <div style={{ fontSize: 12.5 }}>{expiryTag(row)}</div>
            </div>
          )}
        />
      ) : (
        <Table<StaffDocument>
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
                description={search || kindFilter ? 'Tidak ada dokumen yang cocok' : 'Belum ada dokumen'}
              />
            ),
          }}
        />
      )}

      <AppModal
        title={editing ? 'Ubah Dokumen' : 'Tambah Dokumen'}
        subtitle="SK, kontrak, sertifikat, atau berkas lain milik pegawai"
        icon={<PlusOutlined />}
        open={formOpen}
        onCancel={() => setFormOpen(false)}
        onOk={() => void submit()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" initialValues={{ kind: 'sk' }}>
          <Form.Item name="employee_id" label="Pegawai" rules={[{ required: true, message: 'Pilih pegawai' }]}>
            <Select showSearch optionFilterProp="label" options={employeeOptions} placeholder="Pilih pegawai" />
          </Form.Item>
          <Form.Item name="kind" label="Jenis" rules={[{ required: true }]}>
            <Select options={KIND_OPTIONS} />
          </Form.Item>
          <Form.Item name="title" label="Judul" rules={[{ required: true, message: 'Isi judul dokumen' }]}>
            <Input maxLength={160} placeholder="Contoh: SK Pengangkatan 2026" />
          </Form.Item>
          <Form.Item name="number" label="Nomor surat">
            <Input maxLength={80} />
          </Form.Item>
          <Form.Item name="issued_date" label="Tanggal terbit">
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="expiry_date" label="Tanggal kedaluwarsa">
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="file_url" label="Tautan berkas">
            <Input maxLength={500} placeholder="https://…" />
          </Form.Item>
          <Form.Item name="note" label="Catatan">
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        </Form>
      </AppModal>
    </Card>
  )
}
