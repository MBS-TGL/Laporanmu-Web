import { useEffect, useState } from 'react'
import { App, DatePicker, Form, Input } from 'antd'
import { TeamOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { ModalFooter } from '../../../shared/components/ModalFooter'
import { StudentSelect } from '../../../shared/components/StudentSelect'
import { useCreateVisit } from '../visitHooks'

interface VisitModalProps {
  open: boolean
  onClose: () => void
}

interface VisitForm {
  student_id: string
  visitor_name: string
  relation: string
  planned_at: Dayjs
  note?: string
}

export function VisitModal({ open, onClose }: VisitModalProps) {
  const { message } = App.useApp()
  const [form] = Form.useForm<VisitForm>()
  const createMutation = useCreateVisit()
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    form.resetFields()
    form.setFieldsValue({ relation: 'Wali', planned_at: dayjs().add(1, 'hour') })
  }, [open, form])

  const handleSubmit = () => {
    form
      .validateFields()
      .then(async (values) => {
        setSaving(true)
        try {
          await createMutation.mutateAsync({
            student_id: values.student_id,
            visitor_name: values.visitor_name.trim(),
            relation: values.relation.trim(),
            planned_at: values.planned_at.toISOString(),
            note: values.note?.trim() || undefined,
          })
          message.success('Rencana kunjungan dicatat')
          onClose()
        } catch (err) {
          message.error(err instanceof Error ? err.message : 'Gagal mencatat kunjungan')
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
      title="Catat Kunjungan"
      subtitle="Kunjungan wali atau tamu ke santri"
      icon={<TeamOutlined />}
      footer={
        <ModalFooter
          onCancel={onClose}
          onOk={handleSubmit}
          okText="Simpan Kunjungan"
          okLoading={saving}
        />
      }
    >
      <Form<VisitForm> form={form} layout="vertical" style={{ marginTop: 8 }}>
        <Form.Item
          name="student_id"
          label="Santri"
          rules={[{ required: true, message: 'Pilih santri yang dikunjungi' }]}
        >
          <StudentSelect />
        </Form.Item>
        <Form.Item
          name="visitor_name"
          label="Nama Pengunjung"
          rules={[{ required: true, message: 'Nama pengunjung wajib diisi' }]}
        >
          <Input maxLength={120} placeholder="Nama lengkap pengunjung" />
        </Form.Item>
        <Form.Item
          name="relation"
          label="Hubungan dengan Santri"
          rules={[{ required: true, message: 'Hubungan wajib diisi' }]}
        >
          <Input maxLength={60} placeholder="Ayah / Ibu / Wali / Saudara" />
        </Form.Item>
        <Form.Item
          name="planned_at"
          label="Rencana Kunjungan"
          rules={[{ required: true, message: 'Waktu kunjungan wajib diisi' }]}
        >
          <DatePicker showTime={{ format: 'HH:mm' }} format="YYYY-MM-DD HH:mm" style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="note" label="Catatan">
          <Input.TextArea rows={2} maxLength={400} placeholder="Keperluan atau catatan petugas" />
        </Form.Item>
      </Form>
    </AppModal>
  )
}
