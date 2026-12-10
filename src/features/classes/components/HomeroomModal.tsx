import { useEffect } from 'react'
import { Alert, Form, Select } from 'antd'
import { TeamOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { useEmployeesBriefForClasses } from '../hooks'

interface HomeroomModalProps {
  open: boolean
  /** Jumlah kelas yang sedang dipilih di halaman */
  count: number
  submitting: boolean
  onCancel: () => void
  onSubmit: (teacherId: string | null) => void
}

/** Aksi massal "Set Wali Kelas" — padanan halaman Wali Kelas Sidikmu (select wali + Simpan Semua).
 *  Kosongkan pilihan lalu simpan = hapus wali dari semua kelas terpilih. */
export function HomeroomModal({ open, count, submitting, onCancel, onSubmit }: HomeroomModalProps) {
  const [form] = Form.useForm<{ homeroom_employee_id?: string }>()
  const teachersQuery = useEmployeesBriefForClasses()

  useEffect(() => {
    if (!open) return
    form.resetFields()
  }, [open, form])

  const handleFinish = (values: { homeroom_employee_id?: string }) => {
    onSubmit(values.homeroom_employee_id ?? null)
  }

  return (
    <AppModal
      title="Set Wali Kelas Massal"
      subtitle={`${count} kelas terpilih`}
      icon={<TeamOutlined />}
      open={open}
      onCancel={onCancel}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      size="sm"
      destroyOnHidden
    >
      <Alert
        type="warning"
        showIcon
        style={{ marginBottom: 16, borderRadius: 10 }}
        message={`Wali kelas ${count} kelas terpilih akan diganti sekaligus.`}
      />
      <Form form={form} layout="vertical" onFinish={handleFinish} disabled={submitting}>
        <Form.Item name="homeroom_employee_id" label="Wali Kelas" extra="Kosongkan lalu simpan untuk menghapus wali kelas dari kelas terpilih.">
          <Select
            placeholder="Pilih guru (atau kosongkan untuk menghapus)"
            allowClear
            loading={teachersQuery.isPending}
            showSearch
            optionFilterProp="label"
            options={(teachersQuery.data ?? []).map((t) => ({ value: t.id, label: t.name }))}
          />
        </Form.Item>
      </Form>
    </AppModal>
  )
}
