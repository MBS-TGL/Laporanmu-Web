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
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useClassesBrief } from '../../students/hooks'
import { useSubjectsBrief } from '../../subjects/hooks'
import { useCreateLmsMaterial, useDeleteLmsMaterial, useLmsMaterials } from '../hooks'
import { LMS_KIND_LABEL, type LmsKind, type LmsMaterial } from '../types'

const KIND_OPTIONS = (Object.keys(LMS_KIND_LABEL) as LmsKind[]).map((kind) => ({
  value: kind,
  label: LMS_KIND_LABEL[kind],
}))

interface FormState {
  title: string
  kind: LmsKind
  published_at: Dayjs
  due_at?: Dayjs
  class_id?: string
  subject_id?: string
  file_url?: string
  description?: string
}

/** LMS: materi, tugas, dan referensi yang dibagikan ke santri. */
export function MaterialsTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const query = useLmsMaterials()
  const classesQuery = useClassesBrief()
  const subjectsQuery = useSubjectsBrief()
  const createMutation = useCreateLmsMaterial()
  const deleteMutation = useDeleteLmsMaterial()

  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm<FormState>()

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) =>
      !q ? true : `${row.title} ${row.description ?? ''}`.toLowerCase().includes(q),
    )
  }, [query.data, search])

  const columns: TableColumnsType<LmsMaterial> = [
    { title: 'Judul', dataIndex: 'title', key: 'title' },
    {
      title: 'Jenis',
      dataIndex: 'kind',
      key: 'kind',
      width: 120,
      render: (v: LmsKind) => <Tag>{LMS_KIND_LABEL[v]}</Tag>,
    },
    {
      title: 'Kelas',
      key: 'class',
      width: 130,
      render: (_, row) => row.classes?.name ?? 'Semua',
    },
    {
      title: 'Mapel',
      key: 'subject',
      width: 150,
      render: (_, row) => row.subjects?.name ?? '—',
    },
    {
      title: 'Terbit',
      dataIndex: 'published_at',
      key: 'published_at',
      width: 120,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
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
      width: 70,
      render: (_, row) =>
        canWrite ? (
          <Popconfirm
            title="Hapus materi ini?"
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
        title: values.title,
        kind: values.kind,
        published_at: values.published_at.format('YYYY-MM-DD'),
        due_at: values.due_at?.format('YYYY-MM-DD'),
        class_id: values.class_id,
        subject_id: values.subject_id,
        file_url: values.file_url,
        description: values.description,
      },
      {
        onSuccess: () => {
          message.success('Materi ditambahkan')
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
          placeholder="Cari judul atau deskripsi…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          style={{ flex: '1 1 220px', minWidth: 180 }}
        />
        {canWrite && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            Tambah Materi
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
              description={search ? 'Tidak ada yang cocok' : 'Belum ada materi'}
            />
          }
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.title}</span>
                <Tag style={{ marginInlineEnd: 0 }}>{LMS_KIND_LABEL[row.kind]}</Tag>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {dayjs(row.published_at).format('DD/MM/YYYY')}
              </div>
            </div>
          )}
        />
      ) : (
        <Table<LmsMaterial>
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
                description={search ? 'Tidak ada yang cocok' : 'Belum ada materi'}
              />
            ),
          }}
        />
      )}

      <AppModal
        title="Tambah Materi"
        subtitle="Materi, tugas, atau referensi untuk santri"
        icon={<PlusOutlined />}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" initialValues={{ kind: 'materi', published_at: dayjs() }}>
          <Form.Item name="title" label="Judul" rules={[{ required: true, message: 'Isi judul' }]}>
            <Input maxLength={160} />
          </Form.Item>
          <Form.Item name="kind" label="Jenis" rules={[{ required: true }]}>
            <Select options={KIND_OPTIONS} />
          </Form.Item>
          <Form.Item name="published_at" label="Tanggal terbit" rules={[{ required: true }]}>
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="due_at" label="Tenggat (untuk tugas)">
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="class_id" label="Khusus kelas">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Semua kelas"
              options={(classesQuery.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
              loading={classesQuery.isPending}
            />
          </Form.Item>
          <Form.Item name="subject_id" label="Mata pelajaran">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Tanpa mapel"
              options={(subjectsQuery.data ?? []).map((s) => ({ value: s.id, label: s.name }))}
              loading={subjectsQuery.isPending}
            />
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
