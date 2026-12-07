import { useState } from 'react'
import {
  App,
  Button,
  Checkbox,
  Empty,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Space,
  Table,
  Tag,
  Tooltip,
  theme,
  type TableColumnsType,
} from 'antd'
import { DeleteOutlined, EditOutlined, TagsOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { employeeCategoryKeyExists } from '../api'
import {
  useCreateEmployeeCategory,
  useDeleteEmployeeCategory,
  useEmployeeCategories,
  useUpdateEmployeeCategory,
} from '../hooks'
import type { EmployeeCategory, EmployeeCategoryFormValues } from '../types'

interface CategoryManagerModalProps {
  open: boolean
  onClose: () => void
}

const EMPTY_FORM: EmployeeCategoryFormValues = { key: '', label: '', sort_order: 10, is_active: true }

/**
 * Kelola kategori pegawai tanpa tab terpisah — dibuka dari form pegawai, tepat
 * di samping dropdown Jenis Pegawai. Satu modal: form inline (tambah/ubah) di
 * atas, daftar kategori di bawah. Tabel ini master kecil yang jarang berubah,
 * jadi tidak layak jadi tab penuh di halaman.
 */
export function CategoryManagerModal({ open, onClose }: CategoryManagerModalProps) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite, canDelete } = usePermissions()
  const query = useEmployeeCategories()
  const createMutation = useCreateEmployeeCategory()
  const updateMutation = useUpdateEmployeeCategory()
  const deleteMutation = useDeleteEmployeeCategory()

  const [form] = Form.useForm<EmployeeCategoryFormValues>()
  const [editing, setEditing] = useState<EmployeeCategory | null>(null)

  // Buka modal → mulai dari form tambah kosong (penyesuaian state saat render,
  // bukan effect — memenuhi aturan react-hooks/set-state-in-effect).
  const [prevOpen, setPrevOpen] = useState(open)
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) {
      setEditing(null)
      form.setFieldsValue(EMPTY_FORM)
    }
  }

  const startEdit = (row: EmployeeCategory) => {
    setEditing(row)
    form.setFieldsValue({
      key: row.key,
      label: row.label,
      sort_order: row.sort_order,
      is_active: row.is_active,
    })
  }

  const resetForm = () => {
    setEditing(null)
    form.setFieldsValue(EMPTY_FORM)
  }

  const submit = async (values: EmployeeCategoryFormValues) => {
    if (editing) {
      updateMutation.mutate(
        { key: editing.key, values },
        {
          onSuccess: () => {
            message.success('Kategori diperbarui')
            resetForm()
          },
          onError: (err: Error) => message.error(err.message || 'Gagal menyimpan kategori'),
        },
      )
      return
    }
    const exists = await employeeCategoryKeyExists(values.key.trim())
    if (exists) {
      message.error('Kode kategori sudah dipakai')
      return
    }
    createMutation.mutate(values, {
      onSuccess: () => {
        message.success('Kategori ditambahkan')
        resetForm()
      },
      onError: (err: Error) => message.error(err.message || 'Gagal menyimpan kategori'),
    })
  }

  const remove = (row: EmployeeCategory) => {
    deleteMutation.mutate(row.key, {
      onSuccess: () => {
        message.success('Kategori dihapus')
        if (editing?.key === row.key) resetForm()
      },
      onError: (err: Error) => message.error(err.message || 'Gagal menghapus kategori'),
    })
  }

  const submitting = createMutation.isPending || updateMutation.isPending || deleteMutation.isPending

  const columns: TableColumnsType<EmployeeCategory> = [
    {
      title: 'Kategori',
      dataIndex: 'label',
      key: 'label',
      render: (v: string, r) => (
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600 }}>{v}</div>
          <div style={{ fontSize: 12, color: token.colorTextTertiary }}>{r.key}</div>
        </div>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'is_active',
      key: 'is_active',
      width: 100,
      render: (v: boolean) => (v ? <Tag color="success">Aktif</Tag> : <Tag>Nonaktif</Tag>),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 80,
      align: 'right',
      render: (_, r) => (
        <Space size={2}>
          {canWrite && (
            <Tooltip title="Ubah">
              <Button
                type="text"
                size="small"
                icon={<EditOutlined />}
                aria-label={`Ubah ${r.label}`}
                onClick={() => startEdit(r)}
              />
            </Tooltip>
          )}
          {canDelete && (
            <Popconfirm
              title="Hapus kategori ini?"
              description="Pegawai yang memakai kategori ini akan kehilangan labelnya. Tindakan ini permanen."
              okText="Ya, Hapus"
              okButtonProps={{ danger: true }}
              cancelText="Batal"
              onConfirm={() => remove(r)}
            >
              <Tooltip title="Hapus">
                <Button type="text" size="small" danger icon={<DeleteOutlined />} aria-label={`Hapus ${r.label}`} />
              </Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ]

  return (
    <AppModal
      title="Kelola Kategori Pegawai"
      subtitle="Kelompok untuk mengelompokkan guru dan tenaga kependidikan"
      icon={<TagsOutlined />}
      open={open}
      onCancel={onClose}
      size="md"
      destroyOnHidden
      footer={<Button onClick={onClose}>Selesai</Button>}
    >
      <Form<EmployeeCategoryFormValues>
        form={form}
        layout="vertical"
        onFinish={(values) => void submit(values)}
        disabled={submitting}
        initialValues={EMPTY_FORM}
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr 88px', gap: '0 12px' }}>
          <Form.Item
            name="key"
            label="Kode"
            rules={[
              { required: true, message: 'Kode wajib diisi' },
              { pattern: /^[a-z0-9_]+$/, message: 'Huruf kecil, angka, dan garis bawah' },
            ]}
            tooltip={editing ? 'Kode tidak bisa diubah' : 'Kode unik internal'}
          >
            <Input placeholder="guru_tetap" maxLength={40} disabled={Boolean(editing)} />
          </Form.Item>
          <Form.Item
            name="label"
            label="Nama Kategori"
            rules={[{ required: true, message: 'Nama wajib diisi' }]}
          >
            <Input placeholder="Contoh: Guru Tetap" maxLength={80} />
          </Form.Item>
          <Form.Item name="sort_order" label="Urutan">
            <InputNumber style={{ width: '100%' }} min={1} max={999} precision={0} />
          </Form.Item>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
          <Form.Item name="is_active" valuePropName="checked" style={{ marginBottom: 0 }}>
            <Checkbox>Tampilkan di form pegawai</Checkbox>
          </Form.Item>
          <Space style={{ marginLeft: 'auto' }}>
            {editing && (
              <Button onClick={resetForm} disabled={submitting}>
                Batal ubah
              </Button>
            )}
            <Button type="primary" htmlType="submit" loading={submitting}>
              {editing ? 'Simpan Perubahan' : 'Tambah Kategori'}
            </Button>
          </Space>
        </div>
      </Form>

      <div style={{ marginTop: 8 }}>
        <Table<EmployeeCategory>
          rowKey="key"
          size="small"
          columns={columns}
          dataSource={query.data ?? []}
          loading={query.isPending}
          pagination={false}
          scroll={{ y: 260 }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada kategori" /> }}
        />
      </div>
    </AppModal>
  )
}
