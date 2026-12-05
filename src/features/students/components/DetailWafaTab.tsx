import { useMemo, useState } from 'react'
import {
  App,
  Button,
  DatePicker,
  Empty,
  Form,
  Input,
  List,
  Popconfirm,
  Progress,
  Select,
  Tag,
  Typography,
  theme,
} from 'antd'
import { DeleteOutlined, PlusOutlined, TrophyOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { usePermissions } from '../../../shared/hooks/useProfile'
import {
  useCreateWafaProgress,
  useDeleteWafaProgress,
  useWafaProgress,
} from '../hooks'
import {
  WAFA_LEVEL_LABEL,
  WAFA_LEVEL_ORDER,
  type WafaLevel,
  type WafaProgress,
} from '../types'
import { TabEmpty } from './DetailBehaviorTab'

const LEVEL_OPTIONS = WAFA_LEVEL_ORDER.map((level) => ({
  value: level,
  label: WAFA_LEVEL_LABEL[level],
}))

interface DetailWafaTabProps {
  studentId: string
  /** Tingkat terkini dari kartu santri (kolom `students.wafa_level`). */
  currentLevel?: WafaLevel | null
  updatedAt?: string | null
}

/**
 * Tab riwayat ujian Wafa: satu baris satu ujian, menaikkan tingkat santri.
 * Formulir hanya terbuka untuk role writer karena policy `wafa_progress`
 * meniru policy `students` (dua sumber ini tidak boleh bisa berbeda).
 */
export function DetailWafaTab({ studentId, currentLevel, updatedAt }: DetailWafaTabProps) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite, canDelete } = usePermissions()
  const [form] = Form.useForm<{ level: WafaLevel; exam_date: Dayjs; notes?: string }>()
  const [open, setOpen] = useState(false)

  const query = useWafaProgress(studentId)
  const createMutation = useCreateWafaProgress()
  const deleteMutation = useDeleteWafaProgress()

  const rows = useMemo(() => query.data ?? [], [query.data])
  const levelIndex = currentLevel ? WAFA_LEVEL_ORDER.indexOf(currentLevel) : -1
  const atTop = levelIndex === WAFA_LEVEL_ORDER.length - 1

  const openCreate = () => {
    // Default: tingkat berikutnya (berhenti di batas atas, bukan kembali ke Wafa 1).
    const nextLevel = WAFA_LEVEL_ORDER[Math.min(Math.max(levelIndex, -1) + 1, WAFA_LEVEL_ORDER.length - 1)]
    form.setFieldsValue({ level: nextLevel, exam_date: dayjs() })
    setOpen(true)
  }

  const handleSubmit = (values: { level: WafaLevel; exam_date: Dayjs; notes?: string }) => {
    createMutation.mutate(
      {
        student_id: studentId,
        level: values.level,
        exam_date: values.exam_date.format('YYYY-MM-DD'),
        notes: values.notes,
      },
      {
        onSuccess: (row) => {
          message.success(`Ujian ${WAFA_LEVEL_LABEL[row.level]} tercatat`)
          setOpen(false)
          form.resetFields()
        },
        onError: (err: Error) => message.error(err.message || 'Gagal mencatat ujian'),
      },
    )
  }

  const handleDelete = (row: WafaProgress) => {
    deleteMutation.mutate(row.id, {
      onSuccess: () => message.success('Catatan ujian dihapus'),
      onError: (err: Error) => message.error(err.message || 'Gagal menghapus catatan'),
    })
  }

  if (query.isPending) {
    return <List loading style={{ marginTop: 16 }} />
  }

  if (query.isError) {
    return (
      <div style={{ marginTop: 16 }}>
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Gagal memuat riwayat ujian Wafa."
        >
          <Button onClick={() => void query.refetch()}>Coba lagi</Button>
        </Empty>
      </div>
    )
  }

  return (
    <div>
      {/* Ringkas tingkat sekarang: satu titik fokus tab ini. */}
      <div
        style={{
          marginTop: 16,
          padding: 16,
          borderRadius: 14,
          background: token.colorBgContainer,
          border: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span
            aria-hidden
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: token.colorPrimaryBg,
              color: token.colorPrimary,
              display: 'grid',
              placeItems: 'center',
              fontSize: 17,
            }}
          >
            <TrophyOutlined />
          </span>
          <div>
            <div style={{ fontSize: 12, color: token.colorTextSecondary }}>Tingkat saat ini</div>
            <div style={{ fontSize: 17, fontWeight: 700 }}>
              {currentLevel ? WAFA_LEVEL_LABEL[currentLevel] : 'Belum terdata'}
            </div>
          </div>
          {canWrite ? (
            <Button type="primary" icon={<PlusOutlined />} style={{ marginLeft: 'auto' }} onClick={openCreate}>
              {atTop ? 'Catat Ujian Ulang' : 'Catat Ujian'}
            </Button>
          ) : null}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12 }}>
          <Progress
            percent={
              levelIndex >= 0
                ? Math.round(((levelIndex + 1) / WAFA_LEVEL_ORDER.length) * 100)
                : 0
            }
            showInfo={false}
            size="small"
            style={{ flex: 1, marginBottom: 0 }}
          />
          <Typography.Text type="secondary" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
            {levelIndex >= 0 ? `${levelIndex + 1} dari ${WAFA_LEVEL_ORDER.length} tingkat` : '0 dari ' + WAFA_LEVEL_ORDER.length}
          </Typography.Text>
        </div>

        {!canWrite ? (
          <Typography.Text type="secondary" style={{ fontSize: 11.5, display: 'block', marginTop: 8 }}>
            Hanya admin yang dapat mencatat ujian Wafa.
          </Typography.Text>
        ) : null}
        {updatedAt ? (
          <Typography.Text type="secondary" style={{ fontSize: 11.5, display: 'block', marginTop: 4 }}>
            Terakhir diperbarui {dayjs(updatedAt).format('DD MMMM YYYY')}
          </Typography.Text>
        ) : null}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginTop: 20,
          marginBottom: 8,
          flexWrap: 'wrap',
        }}
      >
        <Typography.Text strong style={{ fontSize: 13.5 }}>
          Riwayat ujian
        </Typography.Text>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {rows.length} catatan
        </Typography.Text>
      </div>

      {rows.length === 0 ? (
        <TabEmpty
          title="Belum ada riwayat ujian Wafa"
          description="Santri ini belum pernah dicatat naik tingkat pada sistem."
        />
      ) : (
        <List
          dataSource={rows}
          rowKey="id"
          renderItem={(row) => (
            <List.Item
              actions={
                canDelete
                  ? [
                      <Popconfirm
                        key="delete"
                        title="Hapus catatan ujian ini?"
                        description="Tingkat santri akan disamakan dengan ujian terakhir yang tersisa."
                        onConfirm={() => handleDelete(row)}
                        okText="Ya, Hapus"
                        cancelText="Batal"
                      >
                        <Button
                          type="text"
                          danger
                          size="small"
                          icon={<DeleteOutlined />}
                          loading={deleteMutation.isPending && deleteMutation.variables === row.id}
                          aria-label={`Hapus ujian ${WAFA_LEVEL_LABEL[row.level]}`}
                        />
                      </Popconfirm>,
                    ]
                  : []
              }
            >
              <List.Item.Meta
                title={
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Tag color="green" style={{ borderRadius: 6, marginInlineEnd: 0 }}>
                      {WAFA_LEVEL_LABEL[row.level]}
                    </Tag>
                    <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
                      {dayjs(row.exam_date).format('DD MMMM YYYY')}
                    </Typography.Text>
                  </span>
                }
                description={
                  row.notes ? (
                    <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
                      {row.notes}
                    </Typography.Text>
                  ) : null
                }
              />
            </List.Item>
          )}
        />
      )}

      <AppModal
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        title="Catat Ujian Wafa"
        subtitle={atTop ? 'Ujian ulang tidak mengubah tingkat tertinggi' : 'Satu catatan menaikkan tingkat wafa santri'}
        icon={<TrophyOutlined />}
        okText="Simpan"
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          disabled={createMutation.isPending}
        >
          <Form.Item name="level" label="Tingkat yang dicapai" rules={[{ required: true, message: 'Tingkat wajib dipilih' }]}>
            <Select options={LEVEL_OPTIONS} placeholder="Pilih tingkat" />
          </Form.Item>
          <Form.Item name="exam_date" label="Tanggal ujian" rules={[{ required: true, message: 'Tanggal ujian wajib diisi' }]}>
            <DatePicker style={{ width: '100%' }} format="DD MMM YYYY" disabledDate={(d) => d.isAfter(dayjs(), 'day')} />
          </Form.Item>
          <Form.Item name="notes" label="Catatan">
            <Input.TextArea rows={2} maxLength={300} placeholder="Contoh: lancar, tajwid rata. (opsional)" />
          </Form.Item>
        </Form>
      </AppModal>
    </div>
  )
}
