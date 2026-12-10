import { useMemo } from 'react'
import { Checkbox, DatePicker, Form, Input, Select } from 'antd'
import { IdcardOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { useEmployeesBrief } from '../../employees/hooks'
import { useAcademicYearOptions } from '../../../shared/hooks/useActiveYear'
import { academicYearStart, isInAcademicYear } from '../academicYear'
import type { AssignmentFormValues, PositionAssignment, StaffPosition } from '../types'

interface AssignModalProps {
  open: boolean
  /** Baris yang sedang diubah; null berarti penugasan baru. */
  assignment: PositionAssignment | null
  /** Jabatan yang sudah terpilih saat dibuka dari direktori. */
  presetPositionId?: string
  /**
   * True bila jabatan preset belum punya pemegang utama. Pemegang pertama
   * otomatis ditandai utama, karena jabatan tanpa pemegang utama tidak
   * menghasilkan nama di rapor dan tetap terbaca "Belum ditetapkan".
   */
  presetPrimary?: boolean
  positions: StaffPosition[]
  defaultAcademicYearId?: string
  submitting: boolean
  onCancel: () => void
  onSubmit: (values: AssignmentFormValues) => void
}

type FormShape = Omit<AssignmentFormValues, 'started_at' | 'ended_at'> & {
  started_at: Dayjs
  ended_at?: Dayjs
}

export function AssignModal({
  open,
  assignment,
  presetPositionId,
  presetPrimary = true,
  positions,
  defaultAcademicYearId,
  submitting,
  onCancel,
  onSubmit,
}: AssignModalProps) {
  const [form] = Form.useForm<FormShape>()
  const teachersQuery = useEmployeesBrief()
  const yearsQuery = useAcademicYearOptions()
  const teacherOptions = useMemo(
    () => (teachersQuery.data ?? []).map((t) => ({ value: t.id, label: t.name })),
    [teachersQuery.data],
  )

  const yearOptions = useMemo(
    () =>
      (yearsQuery.data ?? [])
        .slice()
        .sort((a, b) => b.name.localeCompare(a.name))
        .map((y) => ({
          value: y.id,
          label: y.is_locked ? `${y.name} (terkunci)` : y.name,
        })),
    [yearsQuery.data],
  )

  const positionOptions = useMemo(
    () => positions.map((p) => ({ value: p.id, label: p.label })),
    [positions],
  )

  /**
   * Nilai awal form, dihitung saat render dan diberikan lewat `initialValues`.
   *
   * Dulu nilai diisi lewat `useEffect` saat `open` berubah. Kombinasi itu
   * dengan `destroyOnHidden` membuat nilai hilang: effect mengisi form pada
   * instance yang sedang dirender, lalu instance itu dihancurkan dan diganti
   * instance baru yang render-nya terjadi SEBELUM effect jalan ulang (dependensi
   * `open` tidak berubah). Akibatnya kotak "Pemegang utama" tampil kosong
   * walau `presetPrimary` true, dan yang tersimpan `is_primary: false` —
   * jabatan tetap terbaca "Belum ditetapkan" meski sudah diisi.
   */
  const initialValues: Partial<FormShape> = assignment
    ? {
        position_id: assignment.position_id,
        employee_id: assignment.employee_id,
        academic_year_id: assignment.academic_year_id,
        is_primary: assignment.is_primary,
        decree_no: assignment.decree_no ?? undefined,
        note: assignment.note ?? undefined,
        started_at: assignment.started_at ? dayjs(assignment.started_at) : undefined,
        ended_at: assignment.ended_at ? dayjs(assignment.ended_at) : undefined,
      }
    : {
        position_id: presetPositionId,
        academic_year_id: defaultAcademicYearId,
        // Pemegang pertama jabatan yang belum punya pemegang utama langsung
        // ditandai utama; kalau tidak, direktori tetap menampilkan
        // "Belum ditetapkan" meski barisnya tersimpan.
        is_primary: presetPrimary,
        started_at: dayjs(),
      }

  /**
   * Tanggal mulai harus berada di tahun ajaran yang dipilih, karena trigger
   * `check_assignment_year` menolak kombinasi yang tidak cocok. Saat tahun
   * berganti (mis. menetapkan jabatan untuk TA lampau), geser tanggal ke awal
   * tahun itu agar form bisa langsung disimpan tanpa pengguna menebak.
   */
  const handleYearChange = (yearId: string) => {
    const year = (yearsQuery.data ?? []).find((row) => row.id === yearId)
    if (!year) return
    const current = form.getFieldValue('started_at') as Dayjs | undefined
    // Pertahankan tanggal bila masih di tahun ajaran yang sama.
    if (current && isInAcademicYear(current, year.name)) return
    const start = academicYearStart(year.name)
    if (start) form.setFieldValue('started_at', start)
  }

  const handleFinish = (values: FormShape) => {
    onSubmit({
      ...values,
      started_at: values.started_at.format('YYYY-MM-DD'),
      ended_at: values.ended_at ? values.ended_at.format('YYYY-MM-DD') : undefined,
    })
  }

  return (
    <AppModal
      title={assignment ? 'Ubah Penugasan' : 'Tetapkan Jabatan'}
      subtitle="Jabatan berlaku untuk satu tahun ajaran dan dapat berganti tiap periode"
      icon={<IdcardOutlined />}
      open={open}
      onCancel={onCancel}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      size="sm"
      destroyOnHidden
      afterOpenChange={(isOpen) => {
        // Form baru dipasang saat modal benar-benar terbuka (destroyOnHidden),
        // jadi reset di sini berjalan pada instance yang tetap dipakai.
        if (isOpen) form.resetFields()
      }}
    >
      <Form<FormShape>
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        disabled={submitting}
        initialValues={initialValues}
      >
        <Form.Item
          name="position_id"
          label="Jabatan"
          rules={[{ required: true, message: 'Pilih jabatan' }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Pilih jabatan"
            options={positionOptions}
          />
        </Form.Item>

        <Form.Item
          name="employee_id"
          label="Pemegang Jabatan"
          rules={[{ required: true, message: 'Pilih guru' }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Cari nama guru"
            loading={teachersQuery.isPending}
            options={teacherOptions}
            notFoundContent={
              teachersQuery.isPending ? 'Memuat daftar guru…' : 'Belum ada data guru'
            }
          />
        </Form.Item>

        <Form.Item
          name="academic_year_id"
          label="Tahun Ajaran"
          rules={[{ required: true, message: 'Pilih tahun ajaran' }]}
          extra="Tanggal mulai otomatis menyesuaikan tahun ajaran yang dipilih."
        >
          <Select
            placeholder="Pilih tahun ajaran"
            loading={yearsQuery.isPending}
            options={yearOptions}
            onChange={handleYearChange}
          />
        </Form.Item>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 12px' }}>
          <Form.Item
            name="started_at"
            label="Mulai Bertugas"
            rules={[{ required: true, message: 'Tanggal mulai wajib diisi' }]}
            extra="Tanggal ini menentukan tahun ajaran penugasan."
          >
            <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
          </Form.Item>
          <Form.Item name="ended_at" label="Selesai">
            <DatePicker
              style={{ width: '100%' }}
              format="DD/MM/YYYY"
              placeholder="Kosongkan bila aktif"
            />
          </Form.Item>
        </div>

        <Form.Item name="decree_no" label="Nomor SK">
          <Input placeholder="Opsional" maxLength={80} />
        </Form.Item>

        <Form.Item name="note" label="Keterangan">
          <Input.TextArea rows={2} maxLength={300} placeholder="Opsional" />
        </Form.Item>

        <Form.Item
          name="is_primary"
          valuePropName="checked"
          style={{ marginBottom: 0 }}
          extra="Pemegang utama menjadi nama yang dicetak di rapor dan surat untuk jabatan ini."
        >
          <Checkbox>Pemegang utama jabatan</Checkbox>
        </Form.Item>
      </Form>
    </AppModal>
  )
}
