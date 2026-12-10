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
import { useSubjectsBrief } from '../../subjects/hooks'
import {
  useCreateCurriculumDoc,
  useCurriculumDocs,
  useDeleteCurriculumDoc,
  useUpdateCurriculumDoc,
} from '../hooks'
import {
  CURRICULUM_KIND_LABEL,
  type CurriculumDoc,
  type CurriculumKind,
} from '../types'

const KIND_OPTIONS = (Object.keys(CURRICULUM_KIND_LABEL) as CurriculumKind[]).map((kind) => ({
  value: kind,
  label: CURRICULUM_KIND_LABEL[kind],
}))

interface DocFormState {
  subject_id?: string
  kind: CurriculumKind
  grade?: string
  title: string
  description?: string
  file_url?: string
  issued_at?: Dayjs
}

/** Silabus / ATP / modul ajar per mapel dan tingkat. */
export function DocsTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const query = useCurriculumDocs()
  const subjectsQuery = useSubjectsBrief()
  const createMutation = useCreateCurriculumDoc()
  const updateMutation = useUpdateCurriculumDoc()
  const deleteMutation = useDeleteCurriculumDoc()

  const [search, setSearch] = useState('')
  const [kindFilter, setKindFilter] = useState<CurriculumKind | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<CurriculumDoc | null>(null)
  const [form] = Form.useForm<DocFormState>()

  const subjectOptions = useMemo(
    () => (subjectsQuery.data ?? []).map((item) => ({ value: item.id, label: item.name })),
    [subjectsQuery.data],
  )

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) => {
      if (kindFilter && row.kind !== kindFilter) return false
      if (!q) return true
      return `${row.title} ${row.grade ?? ''} ${row.subjects?.name ?? ''}`.toLowerCase().includes(q)
    })
  }, [query.data, search, kindFilter])

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    setFormOpen(true)
  }

  const openEdit = (row: CurriculumDoc) => {
    setEditing(row)
    form.setFieldsValue({
      subject_id: row.subject_id ?? undefined,
      kind: row.kind,
      grade: row.grade ?? undefined,
      title: row.title,
      description: row.description ?? undefined,
      file_url: row.file_url ?? undefined,
      issued_at: row.issued_at ? dayjs(row.issued_at) : undefined,
    })
    setFormOpen(true)
  }

  const submit = async () => {
    const values = await form.validateFields()
    const payload = {
      subject_id: values.subject_id,
      kind: values.kind,
      grade: values.grade,
      title: values.title,
      description: values.description,
      file_url: values.file_url,
      issued_at: values.issued_at ? values.issued_at.format('YYYY-MM-DD') : undefined,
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

  const columns: TableColumnsType<CurriculumDoc> = [
    { title: 'Judul', dataIndex: 'title', key: 'title' },
    {
      title: 'Jenis',
      dataIndex: 'kind',
      key: 'kind',
      width: 120,
      render: (value: CurriculumKind) => (
        <Tag color={value === 'modul_ajar' ? 'blue' : 'default'}>
          {CURRICULUM_KIND_LABEL[value]}
        </Tag>
      ),
    },
    {
      title: 'Mapel',
      key: 'subject',
      width: 170,
      responsive: ['md'],
      render: (_, row) => row.subjects?.name ?? '—',
    },
    {
      title: 'Tingkat',
      dataIndex: 'grade',
      key: 'grade',
      width: 100,
      render: (v: string | null) => v || '—',
    },
    {
      title: 'Terbit',
      dataIndex: 'issued_at',
      key: 'issued_at',
      width: 120,
      render: (v: string | null) => (v ? dayjs(v).format('DD/MM/YYYY') : '—'),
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
          placeholder="Cari judul, mapel, atau tingkat…"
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
              description={search || kindFilter ? 'Tidak ada dokumen yang cocok' : 'Belum ada dokumen kurikulum'}
            />
          }
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.title}</span>
                <Tag style={{ marginInlineEnd: 0 }}>{CURRICULUM_KIND_LABEL[row.kind]}</Tag>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {row.subjects?.name ?? 'Umum'} · {row.grade || 'Semua tingkat'}
              </div>
            </div>
          )}
        />
      ) : (
        <Table<CurriculumDoc>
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
                description={search || kindFilter ? 'Tidak ada dokumen yang cocok' : 'Belum ada dokumen kurikulum'}
              />
            ),
          }}
        />
      )}

      <AppModal
        title={editing ? 'Ubah Dokumen Kurikulum' : 'Tambah Dokumen Kurikulum'}
        subtitle="Silabus, ATP, atau modul ajar"
        icon={<PlusOutlined />}
        open={formOpen}
        onCancel={() => setFormOpen(false)}
        onOk={() => void submit()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" initialValues={{ kind: 'silabus' }}>
          <Form.Item name="kind" label="Jenis" rules={[{ required: true }]}>
            <Select options={KIND_OPTIONS} />
          </Form.Item>
          <Form.Item name="title" label="Judul" rules={[{ required: true, message: 'Isi judul' }]}>
            <Input maxLength={160} />
          </Form.Item>
          <Form.Item name="subject_id" label="Mata pelajaran">
            <Select allowClear showSearch optionFilterProp="label" options={subjectOptions} />
          </Form.Item>
          <Form.Item name="grade" label="Tingkat / kelas">
            <Input maxLength={40} placeholder="Mis. VII, VIII, X IPA" />
          </Form.Item>
          <Form.Item name="issued_at" label="Tanggal berlaku">
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="file_url" label="Tautan berkas">
            <Input maxLength={500} placeholder="https://…" />
          </Form.Item>
          <Form.Item name="description" label="Deskripsi">
            <Input.TextArea rows={3} maxLength={1000} />
          </Form.Item>
        </Form>
      </AppModal>
    </Card>
  )
}
