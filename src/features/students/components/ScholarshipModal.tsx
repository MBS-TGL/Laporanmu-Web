import { useState, type ReactNode } from 'react'
import {
  Button,
  DatePicker,
  Form,
  Grid,
  Input,
  InputNumber,
  Segmented,
  Select,
  Tag,
  theme,
} from 'antd'
import { EditOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { StudentSelect } from '../../../shared/components/StudentSelect'
import { formatDisplayName } from '../../../shared/utils/displayName'
import type { Scholarship, ScholarshipUpsert } from '../scholarship'
import {
  BENEFIT_OPTIONS,
  TARGET_OPTIONS,
  benefitAmountText,
  benefitScopeText,
  type BenefitKind,
  type DiscountTarget,
} from '../scholarshipMeta'

interface ScholarshipModalProps {
  editing: Scholarship | null
  saving: boolean
  onClose: () => void
  onSubmit: (values: ScholarshipUpsert) => void
}

interface FormState {
  student_id: string
  name: string
  type: Scholarship['type']
  amount?: number
  benefit_kind: BenefitKind
  discount_target: DiscountTarget
  period_start: Dayjs
  period_end?: Dayjs
  note?: string
}

const TYPE_OPTIONS = [
  { value: 'internal', label: 'Internal' },
  { value: 'eksternal', label: 'Eksternal' },
]

/**
 * Form beasiswa: kiri isian, kanan ringkasan hidup + catatan (pola modal
 * Prestasi). Ringkasan membaca nilai form, jadi pengguna melihat hasil akhir
 * sebelum menyimpan. Di ponsel ringkasan disembunyikan karena semua nilai
 * sudah terlihat di isian satu kolom; catatan pindah ke bawah tanggal.
 */
export function ScholarshipModal({ editing, saving, onClose, onSubmit }: ScholarshipModalProps) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = screens.md === false
  const [form] = Form.useForm<FormState>()
  const [studentLabel, setStudentLabel] = useState(
    editing
      ? `${formatDisplayName(editing.student?.name) || 'Santri'}${
          editing.student?.classes?.name ? ` · ${editing.student.classes.name}` : ''
        }`
      : '',
  )

  const benefitKind: BenefitKind =
    Form.useWatch('benefit_kind', form) ?? editing?.benefit_kind ?? 'nominal'
  const amount = Form.useWatch('amount', form)
  const discountTarget: DiscountTarget =
    Form.useWatch('discount_target', form) ?? editing?.discount_target ?? 'all'
  const name = Form.useWatch('name', form) ?? editing?.name ?? ''
  const type: Scholarship['type'] = Form.useWatch('type', form) ?? editing?.type ?? 'internal'
  const periodStart = Form.useWatch('period_start', form) as Dayjs | undefined
  const periodEnd = Form.useWatch('period_end', form) as Dayjs | undefined

  const initialValues: Partial<FormState> = editing
    ? {
        student_id: editing.student_id,
        name: editing.name,
        type: editing.type,
        amount: editing.amount,
        benefit_kind: editing.benefit_kind,
        discount_target: editing.discount_target,
        period_start: dayjs(editing.period_start),
        period_end: editing.period_end ? dayjs(editing.period_end) : undefined,
        note: editing.note ?? undefined,
      }
    : {
        type: 'internal',
        benefit_kind: 'nominal',
        discount_target: 'all',
        period_start: dayjs(),
      }

  const benefitValue =
    benefitKind === 'full'
      ? 'Gratis semua'
      : amount && amount > 0
        ? benefitAmountText({
            benefit_kind: benefitKind,
            discount_target: discountTarget,
            amount,
          })
        : 'Belum diisi'
  const scopeValue = benefitScopeText({
    benefit_kind: benefitKind,
    discount_target: discountTarget,
  })

  const summaryRow = (label: string, value: ReactNode, strong = false) => (
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
      <span style={{ color: token.colorTextTertiary }}>{label}</span>
      <span
        style={{
          textAlign: 'right',
          color: strong ? token.colorPrimary : token.colorText,
          fontWeight: strong ? 600 : 500,
          fontVariantNumeric: strong ? 'tabular-nums' : undefined,
        }}
      >
        {value}
      </span>
    </div>
  )

  const summary = (
    <div
      style={{
        padding: 14,
        borderRadius: 12,
        background: token.colorFillQuaternary,
        border: `1px solid ${token.colorBorderSecondary}`,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 10,
        }}
      >
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: token.colorTextTertiary,
          }}
        >
          Ringkasan
        </span>
        <Tag
          variant="filled"
          style={{ marginInlineEnd: 0, borderRadius: 6, background: token.colorFillSecondary }}
        >
          {type === 'internal' ? 'Internal' : 'Eksternal'}
        </Tag>
      </div>
      <div
        style={{
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          fontSize: 15,
          fontWeight: 600,
          lineHeight: 1.35,
        }}
      >
        {name.trim() || 'Nama beasiswa belum diisi'}
      </div>
      <div
        title={studentLabel || undefined}
        style={{
          marginTop: 2,
          minHeight: 18,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          fontSize: 12.5,
          color: token.colorTextSecondary,
        }}
      >
        {studentLabel || 'Santri belum dipilih'}
      </div>
      <div
        style={{
          display: 'grid',
          gap: 7,
          marginTop: 12,
          paddingTop: 12,
          borderTop: `1px solid ${token.colorBorderSecondary}`,
          fontSize: 12.5,
        }}
      >
        {summaryRow('Bantuan', benefitValue, true)}
        {summaryRow('Cakupan', scopeValue)}
        {summaryRow('Mulai', periodStart ? periodStart.format('DD/MM/YYYY') : 'Belum dipilih')}
        {periodEnd && summaryRow('Selesai', periodEnd.format('DD/MM/YYYY'))}
      </div>
    </div>
  )

  // Satu elemen dipakai di satu tempat saja: rel kanan di desktop, alur form
  // di ponsel. Dua Form.Item dengan nama sama akan saling menimpa nilai.
  const noteField = (
    <Form.Item name="note" label="Catatan" style={{ marginTop: isMobile ? 0 : 16 }}>
      <Input.TextArea
        rows={isMobile ? 3 : 6}
        maxLength={300}
        placeholder="Opsional, tambahkan keterangan sumber atau syarat beasiswa"
      />
    </Form.Item>
  )

  const submit = async () => {
    let values: FormState
    try {
      values = await form.validateFields()
    } catch {
      return
    }
    const full = values.benefit_kind === 'full'
    onSubmit({
      student_id: values.student_id,
      name: values.name.trim(),
      type: values.type,
      amount: full ? 0 : (values.amount ?? 0),
      benefit_kind: values.benefit_kind,
      discount_target: full ? 'all' : values.discount_target,
      period_start: values.period_start.format('YYYY-MM-DD'),
      period_end: values.period_end?.format('YYYY-MM-DD'),
      note: values.note?.trim() || undefined,
    })
  }

  return (
    <AppModal
      open
      size="xl"
      title={editing ? 'Edit Beasiswa' : 'Tambah Beasiswa'}
      subtitle="Catat sumber, bentuk bantuan, dan masa berlaku"
      icon={editing ? <EditOutlined /> : <PlusOutlined />}
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 12, color: token.colorTextTertiary }}>* Wajib diisi</span>
          <div style={{ flex: 1 }} />
          <Button onClick={onClose}>Batal</Button>
          <Button type="primary" loading={saving} onClick={() => void submit()}>
            Simpan
          </Button>
        </div>
      }
    >
      <Form form={form} layout="vertical" initialValues={initialValues}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? '1fr' : 'minmax(0, 1fr) 280px',
            columnGap: 24,
            rowGap: 8,
            alignItems: 'start',
          }}
        >
          <div>
            <Form.Item
              name="student_id"
              label="Santri"
              rules={[{ required: true, message: 'Pilih santri' }]}
              style={{ marginBottom: 12 }}
            >
              <StudentSelect
                initialOptions={
                  editing
                    ? [
                        {
                          value: editing.student_id,
                          label: formatDisplayName(editing.student?.name) || 'Santri',
                        },
                      ]
                    : undefined
                }
                onOptionChange={(option) => setStudentLabel(option?.label ?? '')}
              />
            </Form.Item>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
                columnGap: 12,
              }}
            >
              <Form.Item
                name="name"
                label="Nama beasiswa"
                rules={[{ required: true, message: 'Isi nama' }]}
              >
                <Input maxLength={120} placeholder="mis. Beasiswa Kader Muhammadiyah" />
              </Form.Item>
              <Form.Item name="type" label="Jenis" rules={[{ required: true }]}>
                <Select options={TYPE_OPTIONS} />
              </Form.Item>
            </div>

            <div
              style={{
                padding: 12,
                marginBottom: 16,
                borderRadius: 10,
                background: token.colorFillQuaternary,
                border: `1px solid ${token.colorBorderSecondary}`,
              }}
            >
              <Form.Item
                name="benefit_kind"
                label="Bentuk bantuan"
                rules={[{ required: true }]}
                style={{ marginBottom: benefitKind === 'full' ? 0 : 12 }}
              >
                <Segmented block options={BENEFIT_OPTIONS} />
              </Form.Item>
              {benefitKind !== 'full' && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
                    columnGap: 12,
                  }}
                >
                  {benefitKind === 'percent' ? (
                    <Form.Item
                      name="amount"
                      label="Persentase (%)"
                      rules={[
                        { required: true, message: 'Isi persentase' },
                        { type: 'number', min: 1, max: 100, message: 'Isi 1 sampai 100' },
                      ]}
                      style={{ marginBottom: 0 }}
                    >
                      <InputNumber min={1} max={100} style={{ width: '100%' }} />
                    </Form.Item>
                  ) : (
                    <Form.Item
                      name="amount"
                      label="Nominal (Rp)"
                      rules={[
                        { required: true, message: 'Isi nominal' },
                        { type: 'number', min: 1, message: 'Nominal harus lebih dari 0' },
                      ]}
                      style={{ marginBottom: 0 }}
                    >
                      <InputNumber min={1} style={{ width: '100%' }} placeholder="mis. 500.000" />
                    </Form.Item>
                  )}
                  <Form.Item
                    name="discount_target"
                    label="Berlaku untuk"
                    rules={[{ required: true }]}
                    style={{ marginBottom: 0 }}
                  >
                    <Select options={TARGET_OPTIONS} />
                  </Form.Item>
                </div>
              )}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
                columnGap: 12,
              }}
            >
              <Form.Item
                name="period_start"
                label="Mulai"
                rules={[{ required: true, message: 'Pilih tanggal mulai' }]}
              >
                <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="period_end" label="Selesai">
                <DatePicker
                  format="DD-MM-YYYY"
                  style={{ width: '100%' }}
                  placeholder="Pilih tanggal"
                />
              </Form.Item>
            </div>

            {isMobile && noteField}
          </div>

          {!isMobile && (
            <div>
              {summary}
              {noteField}
            </div>
          )}
        </div>
      </Form>
    </AppModal>
  )
}
