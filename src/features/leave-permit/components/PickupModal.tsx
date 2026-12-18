import { useEffect, useState } from 'react'
import { App, DatePicker, Form, Input, Select } from 'antd'
import { LoginOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { ModalFooter } from '../../../shared/components/ModalFooter'
import { StudentSelect } from '../../../shared/components/StudentSelect'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { usePermits } from '../hooks'
import { useCreatePickup } from '../visitHooks'

interface PickupModalProps {
  open: boolean
  onClose: () => void
}

interface PickupForm {
  student_id: string
  leave_permit_id?: string
  picker_name: string
  picker_relation: string
  picker_id_number: string
  proof_url?: string
  out_at: Dayjs
  note?: string
}

export function PickupModal({ open, onClose }: PickupModalProps) {
  const { message } = App.useApp()
  const [form] = Form.useForm<PickupForm>()
  const permitsQuery = usePermits()
  const createMutation = useCreatePickup()
  const [saving, setSaving] = useState(false)

  const permitOptions = (permitsQuery.data ?? [])
    .filter((permit) => permit.status !== 'cancelled')
    .map((permit) => ({
      value: permit.id,
      label: `${permit.student?.name ? formatDisplayName(permit.student.name) : 'Santri'} · ${
        permit.destination
      } · ${permit.leave_date}`,
    }))

  useEffect(() => {
    if (!open) return
    form.resetFields()
    form.setFieldsValue({ out_at: dayjs() })
  }, [open, form])

  const handleSubmit = () => {
    form
      .validateFields()
      .then(async (values) => {
        setSaving(true)
        try {
          await createMutation.mutateAsync({
            student_id: values.student_id,
            leave_permit_id: values.leave_permit_id || undefined,
            picker_name: values.picker_name.trim(),
            picker_relation: values.picker_relation.trim(),
            picker_id_number: values.picker_id_number.trim(),
            proof_url: values.proof_url?.trim() || undefined,
            out_at: values.out_at.toISOString(),
            note: values.note?.trim() || undefined,
          })
          message.success('Penjemputan dicatat')
          onClose()
        } catch (err) {
          message.error(err instanceof Error ? err.message : 'Gagal mencatat penjemputan')
        } finally {
          setSaving(false)
        }
      })
      .catch(() => undefined)
  }

  return (
    <AppModal
      open={open}
      onCancel={onClose}
      size="md"
      title="Catat Penjemputan"
      subtitle="Penjemputan santri oleh wali atau petugas"
      icon={<LoginOutlined />}
      footer={
        <ModalFooter
          onCancel={onClose}
          onOk={handleSubmit}
          okText="Simpan Penjemputan"
          okLoading={saving}
        />
      }
    >
      <Form<PickupForm>
        form={form}
        layout="vertical"
        style={{ marginTop: 8 }}
        onValuesChange={(changed) => {
          if (changed.leave_permit_id) {
            const permit = (permitsQuery.data ?? []).find((p) => p.id === changed.leave_permit_id)
            if (permit?.student_id) form.setFieldValue('student_id', permit.student_id)
          }
        }}
      >
        <Form.Item name="leave_permit_id" label="Izin Keluar Terkait (opsional)">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Tanpa surat izin"
            options={permitOptions}
            loading={permitsQuery.isLoading}
          />
        </Form.Item>
        <Form.Item
          name="student_id"
          label="Santri"
          rules={[{ required: true, message: 'Pilih santri yang dijemput' }]}
        >
          <StudentSelect />
        </Form.Item>
        <Form.Item
          name="picker_name"
          label="Nama Penjemput"
          rules={[{ required: true, message: 'Nama penjemput wajib diisi' }]}
        >
          <Input maxLength={120} placeholder="Nama lengkap penjemput" />
        </Form.Item>
        <Form.Item
          name="picker_relation"
          label="Hubungan dengan Santri"
          rules={[{ required: true, message: 'Hubungan wajib diisi' }]}
        >
          <Input maxLength={60} placeholder="Ayah / Ibu / Wali / Petugas" />
        </Form.Item>
        <Form.Item
          name="picker_id_number"
          label="Nomor Identitas Penjemput"
          rules={[{ required: true, message: 'Nomor identitas wajib diisi' }]}
        >
          <Input maxLength={40} placeholder="NIK / KTP / SIM" />
        </Form.Item>
        <Form.Item
          name="out_at"
          label="Waktu Penjemputan"
          rules={[{ required: true, message: 'Waktu penjemputan wajib diisi' }]}
        >
          <DatePicker showTime={{ format: 'HH:mm' }} format="YYYY-MM-DD HH:mm" style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="proof_url" label="Tautan Bukti (opsional)">
          <Input maxLength={500} placeholder="URL foto/berkas bukti" />
        </Form.Item>
        <Form.Item name="note" label="Catatan">
          <Input.TextArea rows={2} maxLength={400} placeholder="Catatan petugas" />
        </Form.Item>
      </Form>
    </AppModal>
  )
}
