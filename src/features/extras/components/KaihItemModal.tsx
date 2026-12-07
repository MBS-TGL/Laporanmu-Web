import { Form, Input, InputNumber, Select, Switch } from 'antd'
import { OrderedListOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import type { KaihHabitRow, KaihItem, KaihItemUpsert } from '../api'

interface KaihItemModalProps {
  open: boolean
  habits: KaihHabitRow[]
  editing: KaihItem | null
  defaultHabitKey?: string
  saving: boolean
  onClose: () => void
  onSubmit: (value: KaihItemUpsert) => void
}

interface FormValue {
  habit_key: string
  label: string
  points: number
  sort_order: number
  is_active: boolean
}

/** Tambah/edit subkegiatan 7 KAIH. Dirender hanya saat terbuka agar form bersih. */
export function KaihItemModal({ open, habits, editing, defaultHabitKey, saving, onClose, onSubmit }: KaihItemModalProps) {
  const [form] = Form.useForm<FormValue>()

  if (!open) return null

  return (
    <AppModal
      open
      title={editing ? 'Edit Subkegiatan' : 'Tambah Subkegiatan'}
      subtitle="Subkegiatan dinilai 0 sampai 3; poin dibagi rata sesuai nilai."
      icon={<OrderedListOutlined />}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="Simpan"
      confirmLoading={saving}
      width={480}
      destroyOnHidden
    >
      <Form<FormValue>
        form={form}
        layout="vertical"
        initialValues={{
          habit_key: editing?.habit_key ?? defaultHabitKey ?? habits[0]?.key,
          label: editing?.label ?? '',
          points: Number(editing?.points ?? 1),
          sort_order: editing?.sort_order ?? 0,
          is_active: editing?.is_active ?? true,
        }}
        onFinish={(values) => onSubmit(values)}
      >
        <Form.Item name="habit_key" label="Kebiasaan" rules={[{ required: true }]}>
          <Select options={habits.filter((h) => h.is_active).map((h) => ({ value: h.key, label: h.label }))} />
        </Form.Item>
        <Form.Item
          name="label"
          label="Nama Subkegiatan"
          rules={[{ required: true, message: 'Nama subkegiatan wajib diisi' }]}
        >
          <Input placeholder="Contoh: Bangun sebelum pukul 05.00" maxLength={120} />
        </Form.Item>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Form.Item name="points" label="Poin" rules={[{ required: true }]}>
            <InputNumber min={0} step={0.5} style={{ width: '100%' }} addonAfter="poin" />
          </Form.Item>
          <Form.Item name="sort_order" label="Urutan">
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
        </div>
        <Form.Item name="is_active" label="Status" valuePropName="checked">
          <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
        </Form.Item>
      </Form>
    </AppModal>
  )
}
