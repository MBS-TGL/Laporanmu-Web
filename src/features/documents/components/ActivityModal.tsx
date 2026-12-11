import { useEffect } from 'react'
import dayjs, { type Dayjs } from 'dayjs'
import {
  Checkbox,
  Collapse,
  DatePicker,
  Form,
  Input,
  Select,
  Switch,
  Typography,
} from 'antd'
import { CalendarOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import type { CocurricularActivity, CocurricularDim, SubDim } from '../api'

export interface ActivityFormValues {
  title: string
  description: string
  activity_date: Dayjs
  supervisor_id?: string
  is_active: boolean
  class_ids: string[]
  sub_dim_ids: string[]
}

export interface ActivitySubmitValues {
  title: string
  description: string
  activity_date: string
  supervisor_id: string | null
  is_active: boolean
  class_ids: string[]
  sub_dim_ids: string[]
}

interface ActivityModalProps {
  open: boolean
  activity: CocurricularActivity | null
  saving: boolean
  canWrite: boolean
  classes: { id: string; name: string; grade: string | null }[]
  dims: CocurricularDim[]
  subDims: SubDim[]
  supervisors: { id: string; name: string }[]
  onCancel: () => void
  onSubmit: (values: ActivitySubmitValues) => void
}

/** Form tambah/ubah kegiatan kokurikuler beserta sub kelas & sub dimensi. */
export function ActivityModal({
  open,
  activity,
  saving,
  canWrite,
  classes,
  dims,
  subDims,
  supervisors,
  onCancel,
  onSubmit,
}: ActivityModalProps) {
  const [form] = Form.useForm<ActivityFormValues>()

  useEffect(() => {
    if (!open) return
    if (activity) {
      form.setFieldsValue({
        title: activity.title,
        description: activity.description,
        activity_date: dayjs(activity.activity_date),
        supervisor_id: activity.supervisor_id ?? undefined,
        is_active: activity.is_active,
        class_ids: activity.cocurricular_activity_classes.map((row) => row.class_id),
        sub_dim_ids: activity.cocurricular_activity_sub_dims.map((row) => row.sub_dim_id),
      })
    } else {
      form.resetFields()
      form.setFieldsValue({ activity_date: dayjs(), is_active: true })
    }
  }, [open, activity, form])

  const gradeOf = (item: { grade: string | null }) => item.grade ?? 'Lainnya'
  const grades = [...new Set(classes.map(gradeOf))].sort()
  const subsByDim = new Map<string, SubDim[]>()
  for (const sub of subDims) {
    const list = subsByDim.get(sub.dimension_code) ?? []
    list.push(sub)
    subsByDim.set(sub.dimension_code, list)
  }

  const handleFinish = (values: ActivityFormValues) => {
    onSubmit({
      title: values.title.trim(),
      description: values.description?.trim() ?? '',
      activity_date: values.activity_date.format('YYYY-MM-DD'),
      supervisor_id: values.supervisor_id ?? null,
      is_active: values.is_active,
      class_ids: values.class_ids ?? [],
      sub_dim_ids: values.sub_dim_ids ?? [],
    })
  }

  return (
    <AppModal
      open={open}
      onCancel={onCancel}
      title={activity ? 'Ubah Kegiatan Kokurikuler' : 'Tambah Kegiatan Kokurikuler'}
      subtitle="Sub kelas peserta dan sub dimensi yang dinilai dalam kegiatan ini"
      icon={<CalendarOutlined />}
      size="xl"
      okText="Simpan Kegiatan"
      confirmLoading={saving}
      onOk={() => form.submit()}
      okButtonProps={{ disabled: !canWrite }}
      destroyOnHidden
    >
      <Form<ActivityFormValues>
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        disabled={!canWrite || saving}
      >
        <Form.Item
          name="title"
          label="Nama Kegiatan"
          rules={[{ required: true, message: 'Nama kegiatan wajib diisi' }]}
        >
          <Input placeholder="Contoh: Cerdas Finansial" maxLength={160} autoFocus />
        </Form.Item>

        <Form.Item name="description" label="Keterangan / Deskripsi">
          <Input.TextArea
            placeholder="Deskripsi singkat kegiatan (opsional)"
            autoSize={{ minRows: 2, maxRows: 4 }}
            maxLength={600}
          />
        </Form.Item>

        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
          <Form.Item
            name="activity_date"
            label="Tanggal Kegiatan"
            rules={[{ required: true, message: 'Tanggal wajib dipilih' }]}
          >
            <DatePicker style={{ width: '100%' }} allowClear={false} />
          </Form.Item>
          <Form.Item name="supervisor_id" label="Pembina">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Pilih pembina (opsional)"
              options={supervisors.map((item) => ({ value: item.id, label: item.name }))}
            />
          </Form.Item>
        </div>

        <Form.Item name="is_active" label="Status" valuePropName="checked">
          <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
        </Form.Item>

        <Form.Item
          name="class_ids"
          label="Sub Kelas Peserta"
          rules={[
            {
              validator: (_, value: string[] | undefined) =>
                value && value.length > 0
                  ? Promise.resolve()
                  : Promise.reject(new Error('Pilih minimal satu sub kelas')),
            },
          ]}
        >
          <Checkbox.Group style={{ width: '100%' }}>
            <div style={{ display: 'grid', gap: 10 }}>
              {grades.map((grade) => (
                <div key={grade}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {grade}
                  </Typography.Text>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', marginTop: 4 }}>
                    {classes
                      .filter((item) => gradeOf(item) === grade)
                      .map((item) => (
                        <Checkbox key={item.id} value={item.id}>
                          {item.name}
                        </Checkbox>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </Checkbox.Group>
        </Form.Item>

        <Form.Item
          name="sub_dim_ids"
          label="Sub Dimensi yang Dinilai"
          rules={[
            {
              validator: (_, value: string[] | undefined) =>
                value && value.length > 0
                  ? Promise.resolve()
                  : Promise.reject(new Error('Pilih minimal satu sub dimensi')),
            },
          ]}
        >
          <Checkbox.Group style={{ width: '100%' }}>
            <Collapse
              ghost
              items={dims.map((dim) => ({
                key: dim.code,
                label: dim.name,
                children: (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px' }}>
                    {(subsByDim.get(dim.code) ?? []).map((sub) => (
                      <Checkbox key={sub.id} value={sub.id}>
                        {sub.name}
                      </Checkbox>
                    ))}
                  </div>
                ),
              }))}
            />
          </Checkbox.Group>
        </Form.Item>
      </Form>
    </AppModal>
  )
}
