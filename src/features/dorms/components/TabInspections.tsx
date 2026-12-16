import { useMemo, useState } from 'react'
import { App, Button, Card, DatePicker, Empty, Form, Input, Popconfirm, Select, Table, Tag, Typography, theme, type TableColumnsType } from 'antd'
import { CheckCircleOutlined, DeleteOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { usePermissions, useProfile } from '../../../shared/hooks/useProfile'
import {
  useCreateDormInspection,
  useDeleteDormInspection,
  useDormInspections,
  useDorms,
} from '../hooks'
import type { DormInspection } from '../types'

const SCORE_OPTIONS = [
  { value: 1, label: '1 · Sangat kurang' },
  { value: 2, label: '2 · Kurang' },
  { value: 3, label: '3 · Cukup' },
  { value: 4, label: '4 · Baik' },
  { value: 5, label: '5 · Sangat baik' },
]

interface InspectionForm {
  dorm_id: string
  inspected_at: Dayjs
  cleanliness: number
  tidiness: number
  discipline: number
  note?: string
}

function scoreOf(row: DormInspection): number {
  return Math.round(((row.cleanliness + row.tidiness + row.discipline) / 3) * 20)
}

/** Tab inspeksi kebersihan/kerapian/kedisiplinan kamar (migrasi 0165). */
export function TabInspections() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite, canDelete } = usePermissions()
  const { profile } = useProfile()
  const dormsQuery = useDorms()
  const query = useDormInspections()
  const createMutation = useCreateDormInspection()
  const deleteMutation = useDeleteDormInspection()
  const [form] = Form.useForm<InspectionForm>()

  const [search, setSearch] = useState('')
  const [dormFilter, setDormFilter] = useState<string | undefined>()
  const [modalOpen, setModalOpen] = useState(false)

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((r) => {
      if (dormFilter && r.dorm_id !== dormFilter) return false
      if (!q) return true
      return [r.dorm?.name, r.note, r.inspector_name]
        .filter(Boolean)
        .some((text) => String(text).toLowerCase().includes(q))
    })
  }, [query.data, search, dormFilter])

  const openModal = () => {
    form.resetFields()
    form.setFieldsValue({ inspected_at: dayjs(), cleanliness: 4, tidiness: 4, discipline: 4 })
    setModalOpen(true)
  }

  const handleSave = (values: InspectionForm) => {
    createMutation.mutate(
      {
        values: {
          dorm_id: values.dorm_id,
          inspected_at: values.inspected_at.format('YYYY-MM-DD'),
          cleanliness: values.cleanliness,
          tidiness: values.tidiness,
          discipline: values.discipline,
          note: values.note ?? '',
        },
        inspector: { id: profile?.id ?? null, name: profile?.name ?? null },
      },
      {
        onSuccess: () => {
          message.success('Inspeksi kamar disimpan')
          setModalOpen(false)
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menyimpan inspeksi'),
      },
    )
  }

  const columns: TableColumnsType<DormInspection> = [
    {
      title: 'Tanggal',
      key: 'date',
      width: 130,
      render: (_, row) => dayjs(row.inspected_at).format('DD MMM YYYY'),
    },
    {
      title: 'Kamar',
      key: 'dorm',
      render: (_, row) => (
        <span style={{ fontWeight: 500 }}>
          {row.dorm?.name ? formatDisplayName(row.dorm.name) : '-'}
        </span>
      ),
    },
    {
      title: 'Kebersihan',
      key: 'cleanliness',
      width: 100,
      align: 'center',
      render: (_, row) => `${row.cleanliness}/5`,
      responsive: ['md'],
    },
    {
      title: 'Kerapian',
      key: 'tidiness',
      width: 100,
      align: 'center',
      render: (_, row) => `${row.tidiness}/5`,
      responsive: ['md'],
    },
    {
      title: 'Kedisiplinan',
      key: 'discipline',
      width: 110,
      align: 'center',
      render: (_, row) => `${row.discipline}/5`,
      responsive: ['lg'],
    },
    {
      title: 'Skor',
      key: 'score',
      width: 90,
      align: 'center',
      render: (_, row) => {
        const score = scoreOf(row)
        return <Tag color={score >= 80 ? 'green' : score >= 60 ? 'orange' : 'red'}>{score}</Tag>
      },
    },
    {
      title: 'Catatan',
      key: 'note',
      ellipsis: true,
      render: (_, row) => row.note || '-',
      responsive: ['lg'],
    },
    {
      title: 'Inspektur',
      key: 'inspector',
      width: 150,
      render: (_, row) => (row.inspector_name ? formatDisplayName(row.inspector_name) : '-'),
      responsive: ['xl'],
    },
    ...(canDelete
      ? [
          {
            title: 'Aksi',
            key: 'actions',
            width: 70,
            render: (_: unknown, row: DormInspection) => (
              <Popconfirm
                title="Hapus catatan inspeksi ini?"
                onConfirm={() =>
                  deleteMutation.mutate(row.id, {
                    onSuccess: () => message.success('Inspeksi dihapus'),
                    onError: (err: Error) => message.error(err.message || 'Gagal menghapus inspeksi'),
                  })
                }
                okText="Hapus"
                cancelText="Batal"
              >
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label={`Hapus inspeksi ${row.dorm?.name ? formatDisplayName(row.dorm.name) : ''}`}
                />
              </Popconfirm>
            ),
          } satisfies TableColumnsType<DormInspection>[number],
        ]
      : []),
  ]

  return (
    <div>
      <Card>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
            paddingBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Input
            placeholder="Cari kamar / catatan / inspektur…"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: '1 1 160px', minWidth: 150 }}
          />
          <Select
            placeholder="Kamar"
            allowClear
            showSearch
            optionFilterProp="label"
            style={{ flex: '1 1 0', minWidth: 110 }}
            value={dormFilter}
            onChange={setDormFilter}
            loading={dormsQuery.isLoading}
            options={(dormsQuery.data ?? []).map((d) => ({ value: d.id, label: formatDisplayName(d.name) }))}
          />
          {canWrite && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={openModal}
              style={{ marginInlineStart: 'auto' }}
            >
              Inspeksi Kamar
            </Button>
          )}
        </div>

        <Table<DormInspection>
          rowKey="id"
          columns={columns}
          dataSource={rows}
          loading={query.isPending}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  search || dormFilter
                    ? 'Tidak ada inspeksi yang cocok dengan filter'
                    : 'Belum ada inspeksi kamar'
                }
              />
            ),
          }}
          pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }}
          scroll={{ x: true }}
        />
      </Card>

      <AppModal
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        size="lg"
        icon={<CheckCircleOutlined />}
        title="Inspeksi Kamar"
        subtitle="Nilai kebersihan, kerapian, dan kedisiplinan kamar"
        okText="Simpan"
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form<InspectionForm> form={form} layout="vertical" onFinish={handleSave}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 12,
            }}
          >
            <Form.Item
              name="dorm_id"
              label="Kamar"
              rules={[{ required: true, message: 'Kamar wajib dipilih' }]}
              style={{ marginBottom: 16 }}
            >
              <Select
                placeholder="Pilih kamar"
                showSearch
                optionFilterProp="label"
                loading={dormsQuery.isLoading}
                options={(dormsQuery.data ?? []).map((d) => ({ value: d.id, label: formatDisplayName(d.name) }))}
              />
            </Form.Item>
            <Form.Item
              name="inspected_at"
              label="Tanggal Inspeksi"
              rules={[{ required: true, message: 'Tanggal wajib diisi' }]}
              style={{ marginBottom: 16 }}
            >
              <DatePicker style={{ width: '100%' }} format="DD MMM YYYY" />
            </Form.Item>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: 12,
            }}
          >
            <Form.Item
              name="cleanliness"
              label="Kebersihan"
              rules={[{ required: true, message: 'Wajib dipilih' }]}
              style={{ marginBottom: 16 }}
            >
              <Select options={SCORE_OPTIONS} />
            </Form.Item>
            <Form.Item
              name="tidiness"
              label="Kerapian"
              rules={[{ required: true, message: 'Wajib dipilih' }]}
              style={{ marginBottom: 16 }}
            >
              <Select options={SCORE_OPTIONS} />
            </Form.Item>
            <Form.Item
              name="discipline"
              label="Kedisiplinan"
              rules={[{ required: true, message: 'Wajib dipilih' }]}
              style={{ marginBottom: 16 }}
            >
              <Select options={SCORE_OPTIONS} />
            </Form.Item>
          </div>

          <Form.Item name="note" label="Catatan">
            <Input.TextArea rows={2} maxLength={500} placeholder="Temuan atau tindak lanjut (opsional)" />
          </Form.Item>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Skor akhir = rata-rata ketiga nilai × 20 (maksimal 100).
          </Typography.Text>
        </Form>
      </AppModal>
    </div>
  )
}
