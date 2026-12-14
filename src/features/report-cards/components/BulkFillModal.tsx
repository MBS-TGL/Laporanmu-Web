import { Form, Input, InputNumber, Typography } from 'antd'
import { AppModal } from '../../../shared/components/AppModal'
import { ModalFooter } from '../../../shared/components/ModalFooter'
import { SectionDivider } from '../../../shared/components/SectionDivider'
import {
  ORAL_GROUP_LABEL,
  groupCriteria,
  isPracticalKey,
  type Criterion,
} from '../constants'
import type { ReportCardType } from '../types'

export interface BulkFillValues {
  scores: Record<string, number | null>
  weight_kg?: number | null
  height_cm?: number | null
  ziyadah?: string
  murojaah?: string
  total_hafalan?: string
  sholat?: string
  sick_days?: number
  excused_days?: number
  absent_days?: number
  early_leave_days?: number
  notes?: string
  violations?: string
  achievements?: string
}

interface BulkFillModalProps {
  open: boolean
  type: ReportCardType
  criteria: Criterion[]
  maxScore: number
  onClose: () => void
  onApply: (values: BulkFillValues) => void
}

const FORM_NAMES_MONTHLY_EXTRA = ['ziyadah', 'murojaah', 'sholat'] as const
const FORM_NAMES_ATTENDANCE = ['sick_days', 'excused_days', 'absent_days', 'early_leave_days'] as const

/** Isi Massal: nilai yang diisi di modal ini hanya diterapkan ke sel yang masih kosong. */
export function BulkFillModal({ open, type, criteria, maxScore, onClose, onApply }: BulkFillModalProps) {
  const [form] = Form.useForm()
  const isMonthly = type === 'monthly'
  const isOral = type === 'pondok_oral'
  // Fisik/kehadiran/sholat hanya untuk rapor bulanan & umum, bukan rapor ujian.
  const showsSupport = isMonthly || type === 'general'
  // Ujian lisan: fisik/kehadiran tidak dicetak — disembunyikan, kecuali catatan musyrif.
  const valueCriteria = criteria.filter((c) => !isPracticalKey(c.key))
  const practicalCriteria = criteria.filter((c) => isPracticalKey(c.key))
  // Lisan: isian dikelompokkan mengikuti header grid (Materi Hafalan / Tahfidz / Praktik).
  const oralSections = isOral ? groupCriteria(criteria, type) : []

  const renderFields = (items: Criterion[]) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '8px 12px' }}>
      {items.map((c) => (
        <Form.Item key={c.key} name={['scores', c.key]} label={c.label} style={{ marginBottom: 8 }}>
          <InputNumber<number> style={{ width: '100%' }} min={0} max={maxScore} placeholder="Lewati" />
        </Form.Item>
      ))}
    </div>
  )

  const handleApply = async () => {
    const values = await form.validateFields()
    const scores: Record<string, number | null> = {}
    for (const c of criteria) {
      const v = values.scores?.[c.key]
      scores[c.key] = typeof v === 'number' ? v : null
    }
    onApply({
      scores,
      weight_kg: values.weight_kg ?? null,
      height_cm: values.height_cm ?? null,
      ziyadah: values.ziyadah,
      murojaah: values.murojaah,
      total_hafalan: values.total_hafalan,
      sholat: values.sholat,
      sick_days: values.sick_days,
      excused_days: values.excused_days,
      absent_days: values.absent_days,
      early_leave_days: values.early_leave_days,
      notes: values.notes,
      violations: values.violations,
      achievements: values.achievements,
    })
    form.resetFields()
    onClose()
  }

  return (
    <AppModal
      open={open}
      title="Isi Massal"
      subtitle="Hanya sel yang masih kosong yang akan terisi — nilai yang sudah ada tidak ditimpa"
      size="lg"
      onCancel={onClose}
      destroyOnHidden
      footer={
        <ModalFooter
          onCancel={onClose}
          onOk={handleApply}
          okText="Terapkan"
        />
      }
    >
      <Typography.Paragraph type="secondary" style={{ fontSize: 12.5, marginTop: 0 }}>
        Isi hanya bagian yang sama untuk semua santri (misal hari kehadiran atau hafalan). Kolom yang dibiarkan kosong tidak akan mengubah data santri mana pun.
      </Typography.Paragraph>

      <Form form={form} layout="vertical">
        {isOral ? (
          oralSections.map((section) => (
            <div key={section.group}>
              <SectionDivider>{ORAL_GROUP_LABEL[section.group]}</SectionDivider>
              {renderFields(section.items)}
            </div>
          ))
        ) : (
          <>
            <SectionDivider>{`Nilai (skala 0-${maxScore})`}</SectionDivider>
            {renderFields(valueCriteria)}
          </>
        )}

        {!isOral && practicalCriteria.length > 0 && (
          <>
            <SectionDivider>Praktik</SectionDivider>
            {renderFields(practicalCriteria)}
          </>
        )}

        {showsSupport && (
          <>
            <SectionDivider>Kehadiran (hari)</SectionDivider>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(140px, 100%), 1fr))',
                gap: 12,
              }}
            >
              {FORM_NAMES_ATTENDANCE.map((name, i) => (
                <Form.Item
                  key={name}
                  name={name}
                  label={['Sakit', 'Izin', 'Alpa', 'Pulang'][i]}
                  style={{ marginBottom: 8 }}
                >
                  <InputNumber<number> style={{ width: '100%' }} min={0} max={365} precision={0} placeholder="Lewati" />
                </Form.Item>
              ))}
            </div>
          </>
        )}

        {showsSupport && (
          <>
            <SectionDivider>{isMonthly ? 'Hafalan & Ibadah' : 'Fisik'}</SectionDivider>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(140px, 100%), 1fr))',
                gap: 12,
              }}
            >
              {isMonthly ? (
                <>
                  {FORM_NAMES_MONTHLY_EXTRA.map((name) => (
                    <Form.Item
                      key={name}
                      name={name}
                      label={name === 'sholat' ? 'Sholat' : name === 'ziyadah' ? 'Ziyadah' : "Muroja'ah"}
                      style={{ marginBottom: 8 }}
                    >
                      <Input placeholder="Lewati" maxLength={60} />
                    </Form.Item>
                  ))}
                  <Form.Item name="total_hafalan" label="Total Hafalan" style={{ marginBottom: 8 }}>
                    <Input placeholder="Lewati" maxLength={60} />
                  </Form.Item>
                </>
              ) : (
                <>
                  <Form.Item name="weight_kg" label="Berat Badan (kg)" style={{ marginBottom: 8 }}>
                    <InputNumber<number> style={{ width: '100%' }} min={0} max={300} placeholder="Lewati" />
                  </Form.Item>
                  <Form.Item name="height_cm" label="Tinggi Badan (cm)" style={{ marginBottom: 8 }}>
                    <InputNumber<number> style={{ width: '100%' }} min={0} max={250} placeholder="Lewati" />
                  </Form.Item>
                  <Form.Item name="sholat" label="Sholat" style={{ marginBottom: 8 }}>
                    <Input placeholder="Lewati" maxLength={60} />
                  </Form.Item>
                </>
              )}
            </div>
          </>
        )}

        {isMonthly && (
          <>
            <SectionDivider>Catatan Khusus</SectionDivider>
            <Form.Item name="violations" label="Pelanggaran" style={{ marginBottom: 8 }}>
              <Input.TextArea rows={2} placeholder="Lewati" maxLength={300} />
            </Form.Item>
            <Form.Item name="achievements" label="Prestasi" style={{ marginBottom: 8 }}>
              <Input.TextArea rows={2} placeholder="Lewati" maxLength={300} />
            </Form.Item>
          </>
        )}

        <Form.Item name="notes" label="Catatan Musyrif" style={{ marginTop: 12 }}>
          <Input.TextArea rows={2} placeholder="Lewati" maxLength={500} />
        </Form.Item>
      </Form>
    </AppModal>
  )
}
