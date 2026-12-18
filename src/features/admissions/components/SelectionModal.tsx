import { useEffect, useState } from 'react'
import { App, Col, DatePicker, Form, Input, InputNumber, Row, Select, Typography } from 'antd'
import { CalendarOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { ModalFooter } from '../../../shared/components/ModalFooter'
import { useSaveAdmissionTest } from '../hooks'
import { testOfType } from '../admissionPipeline'
import {
  TEST_STATUS_META,
  TEST_TYPE_LABEL,
  type Admission,
  type AdmissionTest,
  type AdmissionTestStatus,
  type AdmissionTestType,
  type AdmissionTestUpsert,
} from '../types'

interface SelectionModalProps {
  open: boolean
  admission: Admission | null
  tests: AdmissionTest[]
  onClose: () => void
}

type SelectionFormValues = Record<
  string,
  Dayjs | AdmissionTestStatus | number | string | null | undefined
>

const TEST_TYPES: AdmissionTestType[] = ['tes', 'wawancara']

const STATUS_OPTIONS = (
  Object.keys(TEST_STATUS_META) as AdmissionTestStatus[]
).map((key) => ({ value: key, label: TEST_STATUS_META[key].label }))

export function SelectionModal({ open, admission, tests, onClose }: SelectionModalProps) {
  const { message } = App.useApp()
  const [form] = Form.useForm<SelectionFormValues>()
  const saveMutation = useSaveAdmissionTest()
  const [saving, setSaving] = useState(false)
  const testsKey = tests
    .map((test) => `${test.id}:${test.test_type}:${test.scheduled_date}:${test.status}:${test.score}:${test.note ?? ''}`)
    .join('|')

  useEffect(() => {
    if (!open || !admission) return
    const values: SelectionFormValues = {}
    for (const type of TEST_TYPES) {
      const existing = testOfType(tests, type)
      values[`${type}_date`] = existing?.scheduled_date ? dayjs(existing.scheduled_date) : undefined
      values[`${type}_status`] = existing?.status ?? 'pending'
      values[`${type}_score`] = existing?.score ?? null
      values[`${type}_note`] = existing?.note ?? ''
    }
    form.resetFields()
    form.setFieldsValue(values)
    // testsKey mewakili isi `tests` agar reset tidak berjalan tiap render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, admission?.id, testsKey, form])

  const handleSubmit = () => {
    if (!admission) return
    form
      .validateFields()
      .then(async (values) => {
        setSaving(true)
        try {
          const payloads: AdmissionTestUpsert[] = []
          for (const type of TEST_TYPES) {
            const existing = testOfType(tests, type)
            const date = values[`${type}_date`] as Dayjs | undefined
            const status = (values[`${type}_status`] as AdmissionTestStatus | undefined) ?? existing?.status ?? 'pending'
            const score = (values[`${type}_score`] as number | null | undefined) ?? null
            const note = String(values[`${type}_note`] ?? '').trim()
            if (!date && !existing && status === 'pending' && score === null && !note) continue
            payloads.push({
              id: existing?.id,
              admission_id: admission.id,
              test_type: type,
              scheduled_date: date
                ? date.format('YYYY-MM-DD')
                : existing?.scheduled_date ?? dayjs().format('YYYY-MM-DD'),
              status,
              score,
              note: note || null,
            })
          }
          if (payloads.length === 0) {
            message.info('Tidak ada jadwal atau skor seleksi untuk disimpan')
            onClose()
            return
          }
          await Promise.all(payloads.map((payload) => saveMutation.mutateAsync(payload)))
          message.success('Jadwal dan skor seleksi disimpan')
          onClose()
        } catch (err) {
          message.error(err instanceof Error ? err.message : 'Gagal menyimpan seleksi')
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
      size="lg"
      title="Atur Tes Seleksi"
      subtitle={admission ? `${admission.full_name} · ${admission.registration_number}` : undefined}
      icon={<CalendarOutlined />}
      footer={
        <ModalFooter
          onCancel={onClose}
          onOk={handleSubmit}
          okText="Simpan Seleksi"
          okLoading={saving}
          okDisabled={!admission}
        />
      }
    >
      <Form<SelectionFormValues> form={form} layout="vertical" style={{ marginTop: 8 }}>
        {TEST_TYPES.map((type) => (
          <div key={type} style={{ marginBottom: 8 }}>
            <Typography.Title level={5} style={{ margin: '0 0 10px' }}>
              {TEST_TYPE_LABEL[type]}
            </Typography.Title>
            <Row gutter={10}>
              <Col xs={24} sm={8}>
                <Form.Item name={`${type}_date`} label="Jadwal">
                  <DatePicker format="YYYY-MM-DD" style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={12} sm={7}>
                <Form.Item name={`${type}_status`} label="Kehadiran">
                  <Select options={STATUS_OPTIONS} />
                </Form.Item>
              </Col>
              <Col xs={12} sm={9}>
                <Form.Item
                  name={`${type}_score`}
                  label="Skor (0-100)"
                  rules={[{ type: 'number', min: 0, max: 100, message: 'Skor 0 sampai 100' }]}
                >
                  <InputNumber min={0} max={100} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col span={24}>
                <Form.Item name={`${type}_note`} label="Catatan" style={{ marginBottom: 8 }}>
                  <Input maxLength={300} placeholder="Catatan panitia untuk tahap ini" />
                </Form.Item>
              </Col>
            </Row>
          </div>
        ))}
      </Form>
    </AppModal>
  )
}
