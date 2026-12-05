import { useEffect } from 'react'
import { Button, Checkbox, Form, Input, InputNumber, Popconfirm, Select, Space } from 'antd'
import { ApartmentOutlined, DeleteOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { POSITION_GROUP_META, POSITION_GROUP_ORDER } from '../types'
import type { PositionFormValues, StaffPosition } from '../types'

interface PositionModalProps {
  open: boolean
  position: StaffPosition | null
  submitting: boolean
  canDelete: boolean
  onCancel: () => void
  onSubmit: (values: PositionFormValues) => void
  onDelete: () => void
}

export function PositionModal({
  open,
  position,
  submitting,
  canDelete,
  onCancel,
  onSubmit,
  onDelete,
}: PositionModalProps) {
  const [form] = Form.useForm<PositionFormValues>()

  useEffect(() => {
    if (!open) return
    if (position) {
      form.setFieldsValue({
        label: position.label,
        label_ar: position.label_ar ?? undefined,
        description: position.description ?? undefined,
        group_key: position.group_key,
        sort_order: position.sort_order,
        is_signing: position.is_signing,
      })
    } else {
      form.resetFields()
    }
  }, [open, position, form])

  return (
    <AppModal
      title={position ? 'Ubah Jabatan' : 'Tambah Jabatan'}
      subtitle="Nama dan kelompok jabatan yang tampil di direktori organisasi"
      icon={<ApartmentOutlined />}
      open={open}
      onCancel={onCancel}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      size="sm"
      destroyOnHidden
      footer={
        position ? (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            {canDelete ? (
              <Popconfirm
                title="Hapus jabatan ini?"
                description="Jabatan disembunyikan dari direktori. Riwayat penugasan tetap tersimpan."
                okText="Ya, Hapus"
                okButtonProps={{ danger: true }}
                cancelText="Batal"
                onConfirm={onDelete}
              >
                <Button danger icon={<DeleteOutlined />}>
                  Hapus
                </Button>
              </Popconfirm>
            ) : (
              <span />
            )}
            <Space>
              <Button onClick={onCancel}>Batal</Button>
              <Button type="primary" loading={submitting} onClick={() => form.submit()}>
                Simpan
              </Button>
            </Space>
          </div>
        ) : undefined
      }
    >
      <Form<PositionFormValues>
        form={form}
        layout="vertical"
        onFinish={onSubmit}
        disabled={submitting}
        initialValues={{ group_key: 'leadership', sort_order: 10, is_signing: false }}
      >
        <Form.Item
          name="label"
          label="Nama Jabatan"
          rules={[{ required: true, message: 'Nama jabatan wajib diisi' }]}
        >
          <Input placeholder="Contoh: Kepala Sekolah" maxLength={80} />
        </Form.Item>

        <Form.Item name="label_ar" label="Nama Jabatan (Arab)">
          <Input placeholder="Opsional, untuk kop rapor" maxLength={80} dir="rtl" />
        </Form.Item>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 12px' }}>
          <Form.Item name="group_key" label="Kelompok" rules={[{ required: true }]}>
            <Select
              options={POSITION_GROUP_ORDER.map((key) => ({
                value: key,
                label: POSITION_GROUP_META[key].label,
              }))}
            />
          </Form.Item>
          <Form.Item name="sort_order" label="Urutan">
            <InputNumber style={{ width: '100%' }} min={1} max={999} precision={0} />
          </Form.Item>
        </div>

        <Form.Item name="description" label="Uraian Tugas">
          <Input.TextArea rows={3} maxLength={300} placeholder="Ringkasan tugas jabatan ini" />
        </Form.Item>

        <Form.Item name="is_signing" valuePropName="checked" style={{ marginBottom: 0 }}>
          <Checkbox>Berwenang menandatangani rapor dan surat resmi</Checkbox>
        </Form.Item>
      </Form>
    </AppModal>
  )
}
