import { Form, Input, Switch, TimePicker } from 'antd'
import { ClockCircleOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import type { AttendanceShift, AttendanceShiftFormValues } from './types'

interface ShiftModalProps {
  open: boolean
  shift: AttendanceShift | null
  saving: boolean
  onClose: () => void
  onSubmit: (values: AttendanceShiftFormValues) => void
}

interface FormValue {
  name: string
  mon_thu_late?: Dayjs
  mon_thu_early?: Dayjs
  fri_late?: Dayjs
  fri_early?: Dayjs
  sat_sun_late?: Dayjs
  sat_sun_early?: Dayjs
  is_active: boolean
}

const toTime = (v?: Dayjs): string | null => (v ? v.format('HH:mm:ss') : null)
const toDayjs = (v: string | null): Dayjs | undefined => (v ? dayjs(v, 'HH:mm:ss') : undefined)

/** Modal shift: tiga kelompok hari (Senin-Kamis, Jumat, Sabtu-Minggu). */
export function ShiftModal({ open, shift, saving, onClose, onSubmit }: ShiftModalProps) {
  const [form] = Form.useForm<FormValue>()

  if (!open) return null

  const groups: { key: string; title: string; late: keyof FormValue; early: keyof FormValue }[] = [
    { key: 'mon_thu', title: 'Senin - Kamis', late: 'mon_thu_late', early: 'mon_thu_early' },
    { key: 'fri', title: 'Jumat', late: 'fri_late', early: 'fri_early' },
    { key: 'sat_sun', title: 'Sabtu - Minggu', late: 'sat_sun_late', early: 'sat_sun_early' },
  ]

  return (
    <AppModal
      open
      title={shift ? 'Edit Jadwal Presensi' : 'Tambah Jadwal Presensi'}
      subtitle="Batas telat dan jam pulang awal per kelompok hari."
      icon={<ClockCircleOutlined />}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="Simpan Jadwal"
      confirmLoading={saving}
      width={480}
      destroyOnHidden
    >
      <Form<FormValue>
        form={form}
        layout="vertical"
        initialValues={{
          name: shift?.name ?? '',
          mon_thu_late: toDayjs(shift?.mon_thu_late ?? null),
          mon_thu_early: toDayjs(shift?.mon_thu_early ?? null),
          fri_late: toDayjs(shift?.fri_late ?? null),
          fri_early: toDayjs(shift?.fri_early ?? null),
          sat_sun_late: toDayjs(shift?.sat_sun_late ?? null),
          sat_sun_early: toDayjs(shift?.sat_sun_early ?? null),
          is_active: shift?.is_active ?? true,
        }}
        onFinish={(values) =>
          onSubmit({
            name: values.name.trim(),
            mon_thu_late: toTime(values.mon_thu_late),
            mon_thu_early: toTime(values.mon_thu_early),
            fri_late: toTime(values.fri_late),
            fri_early: toTime(values.fri_early),
            sat_sun_late: toTime(values.sat_sun_late),
            sat_sun_early: toTime(values.sat_sun_early),
            is_active: values.is_active,
          })
        }
      >
        <Form.Item
          name="name"
          label="Nama Jadwal / Shift"
          rules={[{ required: true, message: 'Nama shift wajib diisi' }]}
        >
          <Input placeholder="Contoh: Kelas X (Pagi)" maxLength={80} />
        </Form.Item>

        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 10 }}>Pengaturan Jam Presensi</div>

        {groups.map((g) => (
          <div
            key={g.key}
            style={{ background: 'rgba(0,0,0,0.02)', borderRadius: 10, padding: 12, marginBottom: 10 }}
          >
            <div style={{ fontWeight: 600, marginBottom: 8 }}>{g.title}</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Form.Item name={g.late} label="Batas Telat" style={{ marginBottom: 0 }}>
                <TimePicker format="HH:mm" style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name={g.early} label="Pulang Awal" style={{ marginBottom: 0 }}>
                <TimePicker format="HH:mm" style={{ width: '100%' }} />
              </Form.Item>
            </div>
          </div>
        ))}

        <Form.Item name="is_active" label="Status" valuePropName="checked" style={{ marginBottom: 0 }}>
          <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
        </Form.Item>
      </Form>
    </AppModal>
  )
}
