import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  Empty,
  Form,
  Grid,
  Input,
  InputNumber,
  Table,
  Tag,
  theme,
  type TableColumnsType,
} from 'antd'
import { CheckOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList } from '../../../shared/components/CardList'
import { useRbac } from '../../../shared/rbac/useRbac'
import { useGradeLmsSubmission, useLmsSubmissions } from '../hooks'
import type { LmsSubmission } from '../types'

/** Pengumpulan tugas yang masuk lewat halaman publik (kode registrasi + PIN). */
export function SubmissionsTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { can } = useRbac()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const canGrade = can('curriculum:update')

  const query = useLmsSubmissions()
  const gradeMutation = useGradeLmsSubmission()

  const [search, setSearch] = useState('')
  const [grading, setGrading] = useState<LmsSubmission | null>(null)
  const [form] = Form.useForm<{ score: number }>()

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) =>
      !q
        ? true
        : `${row.student?.name ?? ''} ${row.material?.title ?? ''}`
            .toLowerCase()
            .includes(q),
    )
  }, [query.data, search])

  const columns: TableColumnsType<LmsSubmission> = [
    { title: 'Tugas', key: 'material', render: (_, row) => row.material?.title ?? '—' },
    { title: 'Santri', key: 'student', render: (_, row) => row.student?.name ?? '—' },
    {
      title: 'Kelas',
      key: 'class',
      width: 130,
      render: (_, row) => row.student?.classes?.name ?? '—',
    },
    {
      title: 'Dikirim',
      dataIndex: 'submitted_at',
      key: 'submitted_at',
      width: 120,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
    },
    {
      title: 'Tautan',
      dataIndex: 'file_url',
      key: 'file_url',
      width: 90,
      render: (v: string) => (
        <a href={v} target="_blank" rel="noreferrer">
          Buka
        </a>
      ),
    },
    {
      title: 'Nilai',
      dataIndex: 'score',
      key: 'score',
      width: 90,
      align: 'right',
      render: (v: number | null) => (v === null ? '—' : v),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (v: LmsSubmission['status']) => (
        <Tag color={v === 'graded' ? 'green' : 'gold'}>
          {v === 'graded' ? 'Dinilai' : 'Masuk'}
        </Tag>
      ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 90,
      render: (_, row) =>
        canGrade ? (
          <Button
            size="small"
            icon={<CheckOutlined />}
            onClick={() => {
              setGrading(row)
              form.setFieldsValue({ score: row.score ?? 0 })
            }}
          >
            Nilai
          </Button>
        ) : null,
    },
  ]

  const submitGrade = async () => {
    if (!grading) return
    const values = await form.validateFields()
    gradeMutation.mutate(
      { id: grading.id, score: values.score },
      {
        onSuccess: () => {
          message.success('Nilai disimpan')
          setGrading(null)
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menyimpan nilai'),
      },
    )
  }

  return (
    <Card styles={{ body: { padding: 16 } }}>
      <Input
        allowClear
        placeholder="Cari santri atau tugas…"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        style={{ maxWidth: 320, marginBottom: 12 }}
      />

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
              description={search ? 'Tidak ada yang cocok' : 'Belum ada pengumpulan'}
            />
          }
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.student?.name ?? '—'}</span>
                <Tag style={{ marginInlineEnd: 0 }} color={row.status === 'graded' ? 'green' : 'gold'}>
                  {row.score ?? '—'}
                </Tag>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {row.material?.title ?? '—'} · {dayjs(row.submitted_at).format('DD/MM/YYYY')}
              </div>
            </div>
          )}
        />
      ) : (
        <Table<LmsSubmission>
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
                description={search ? 'Tidak ada yang cocok' : 'Belum ada pengumpulan'}
              />
            ),
          }}
        />
      )}

      <AppModal
        title="Nilai Pengumpulan"
        subtitle={grading ? `${grading.student?.name ?? '—'} · ${grading.material?.title ?? '—'}` : undefined}
        icon={<CheckOutlined />}
        open={grading !== null}
        onCancel={() => setGrading(null)}
        onOk={() => void submitGrade()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={gradeMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="score"
            label="Nilai (0–100)"
            rules={[{ required: true, message: 'Isi nilai' }]}
          >
            <InputNumber min={0} max={100} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </AppModal>
    </Card>
  )
}
