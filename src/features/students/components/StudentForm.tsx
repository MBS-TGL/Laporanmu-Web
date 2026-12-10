import { useEffect } from 'react'
import { Button, Col, Collapse, DatePicker, Form, Input, InputNumber, Row, Select } from 'antd'
import { ReloadOutlined, UserOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { SectionDivider } from '../../../shared/components/SectionDivider'
import { useClassesBrief, useDormsBrief, useExistingStudentCodes, useStudentGuardians } from '../hooks'
import { generateRegistrationCode } from '../api'
import {
  EDUCATION_OPTIONS,
  GUARDIAN_RELATION_OPTIONS,
  INCOME_OPTIONS,
  RELIGION_OPTIONS,
} from '../status'
import type { GuardianRelation, Student, StudentFormValues, StudentGuardianInput } from '../types'
import { WAFA_LEVEL_LABEL, WAFA_LEVEL_ORDER } from '../types'

interface StudentFormProps {
  open: boolean
  student: Student | null
  submitting: boolean
  onCancel: () => void
  onSubmit: (values: StudentFormValues) => void
}

const STATUS_OPTIONS = [
  { value: 'active', label: 'Aktif' },
  { value: 'graduated', label: 'Lulus' },
  { value: 'transferred', label: 'Pindah' },
  { value: 'left', label: 'Keluar' },
]

const CHILD_STATUS_OPTIONS = ['Anak Kandung', 'Anak Angkat', 'Anak Tiri'].map((s) => ({
  value: s,
  label: s,
}))

const UNIFORM_SIZE_OPTIONS = ['S', 'M', 'L', 'XL', 'XXL'].map((s) => ({ value: s, label: s }))

/** Tingkat Wafa: Wafa 1-5 lalu Bab Tajwid lalu Gharib (label dari modul halaqah). */
const WAFA_LEVEL_OPTIONS = WAFA_LEVEL_ORDER.map((level) => ({
  value: level,
  label: WAFA_LEVEL_LABEL[level],
}))

/** Blok Orang Tua: nama path form `guardian_fields.<relation>.<field>` */
const GUARDIAN_BLOCKS: { relation: GuardianRelation; label: string; noun: string }[] = [
  { relation: 'father', label: 'Data Ayah', noun: 'ayah' },
  { relation: 'mother', label: 'Data Ibu', noun: 'ibu' },
  { relation: 'guardian', label: 'Data Wali', noun: 'wali' },
]

type GuardianFieldKey = 'name' | 'nik' | 'birth_year' | 'phone' | 'education' | 'occupation' | 'income_range' | 'address'
type GuardianFieldsShape = Partial<Record<GuardianRelation, Partial<Record<GuardianFieldKey, string>>>>

interface StudentFormShape extends Omit<StudentFormValues, 'birth_date' | 'admitted_at' | 'guardians'> {
  birth_date?: Dayjs
  admitted_at?: Dayjs
  guardian_fields?: GuardianFieldsShape
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Col span={24}>
      <SectionDivider>{children}</SectionDivider>
    </Col>
  )
}

/**
 * Field Kelas, dipisah ke komponen sendiri.
 *
 * Satu-satunya alasan `Form.useWatch('status')` ada di form ini adalah aturan
 * "Kelas wajib kecuali alumni". Saat hook itu dipasang di komponen utama, SETIAP
 * ketikan di 37 field me-render ulang seluruh form — karena useWatch di level
 * form berlangganan ke semua nilai. Dengan memindahkannya ke sini, hanya field
 * ini yang ikut berubah ketika `status` berubah.
 */
function ClassField({
  form,
  classes,
  loading,
}: {
  form: ReturnType<typeof Form.useForm<StudentFormShape>>[0]
  classes: { value: string; label: string }[]
  loading: boolean
}) {
  const statusValue = Form.useWatch('status', form)
  return (
    <Col xs={24} sm={12}>
      <Form.Item
        name="class_id"
        label="Kelas"
        rules={[{ required: statusValue !== 'graduated', message: 'Kelas wajib dipilih' }]}
      >
        <Select
          placeholder="Pilih kelas"
          loading={loading}
          options={classes}
          showSearch
          optionFilterProp="label"
        />
      </Form.Item>
    </Col>
  )
}

/** Baris guardian dikirim hanya bila ada minimal satu field terisi */
function collectGuardians(fields?: GuardianFieldsShape): StudentGuardianInput[] {
  if (!fields) return []
  const rows: StudentGuardianInput[] = []
  for (const { relation } of GUARDIAN_BLOCKS) {
    const block = fields[relation] ?? {}
    const hasValue = Object.values(block).some((v) => v && v.trim() !== '')
    if (!hasValue) continue
    rows.push({
      relation,
      name: block.name?.trim() || undefined,
      nik: block.nik?.trim() || undefined,
      birth_year: block.birth_year?.trim() ? Number(block.birth_year.trim()) : undefined,
      phone: block.phone?.trim() || undefined,
      education: block.education || undefined,
      occupation: block.occupation?.trim() || undefined,
      income_range: block.income_range || undefined,
      address: block.address?.trim() || undefined,
    })
  }
  return rows
}

export function StudentForm({ open, student, submitting, onCancel, onSubmit }: StudentFormProps) {
  const [form] = Form.useForm<StudentFormShape>()
  const classesQuery = useClassesBrief()
  const dormsQuery = useDormsBrief()
  // Data ayah/ibu/wali ada di tabel terpisah (0020) — diambil saat edit
  const guardiansQuery = useStudentGuardians(student?.id, open && !!student)
  // Daftar kode existing (cached) — sumber validasi duplikat & generator kode
  const existingCodesQuery = useExistingStudentCodes(open)
  // Alumni (status lulus) tidak punya class_id — kelas hanya wajib untuk siswa aktif.
  // `useWatch`-nya tinggal di ClassField, bukan di sini: lihat komentar di sana.

  const handleRegenerateCode = () => {
    form.setFieldsValue({ registration_code: generateRegistrationCode(existingCodesQuery.data ?? []) })
  }

  useEffect(() => {
    if (!open) return
    // Instance form dipakai ulang antar santri dan `setFieldsValue` menggabung
    // nilai lama (bukan mengganti). Tanpa reset, blok `guardian_fields` milik
    // santri sebelumnya tetap tampil saat membuka santri lain — terutama selama
    // query guardian santri baru belum selesai. Reset dulu, baru isi.
    form.resetFields()
    if (student) {
      form.setFieldsValue({
        name: student.name,
        nickname: student.nickname ?? undefined,
        registration_code: student.registration_code,
        class_id: student.class_id ?? '',
        dorm_id: student.dorm_id ?? undefined,
        gender: student.gender ?? undefined,
        status: student.status,
        wafa_level: student.wafa_level ?? undefined,
        nisn: student.nisn ?? undefined,
        nis: student.nis ?? undefined,
        nik: student.nik ?? undefined,
        phone: student.phone ?? undefined,
        birth_place: student.birth_place ?? undefined,
        birth_date: student.birth_date ? dayjs(student.birth_date) : undefined,
        religion: student.religion ?? undefined,
        address: student.address ?? undefined,
        guardian_name: student.guardian_name ?? undefined,
        guardian_relation: student.guardian_relation ?? undefined,
        kk_number: student.kk_number ?? undefined,
        child_status: student.child_status ?? undefined,
        child_number: student.child_number ?? undefined,
        siblings_count: student.siblings_count ?? undefined,
        home_phone: student.home_phone ?? undefined,
        origin_school: student.origin_school ?? undefined,
        origin_graduation_year: student.origin_graduation_year ?? undefined,
        admitted_at: student.admitted_at ? dayjs(student.admitted_at) : undefined,
        uniform_size: student.uniform_size ?? undefined,
        tags: student.tags ?? [],
      })
    } else {
      form.resetFields()
      form.setFieldsValue({ status: 'active', tags: [] })
    }
  }, [open, student, form])

  // Mode tambah: kode REG-XXXX-XXXX terisi otomatis begitu daftar kode termuat
  // (hanya bila field masih kosong — tidak menimpa hasil editan user).
  useEffect(() => {
    if (!open || student || !existingCodesQuery.data?.length) return
    if (!form.getFieldValue('registration_code')) {
      form.setFieldsValue({ registration_code: generateRegistrationCode(existingCodesQuery.data) })
    }
  }, [open, student, existingCodesQuery.data, form])

  // Prefill blok ayah/ibu/wali begitu data guardians termuat
  useEffect(() => {
    if (!open || !student || !guardiansQuery.data) return
    const shape: GuardianFieldsShape = {}
    for (const g of guardiansQuery.data) {
      shape[g.relation] = {
        name: g.name ?? undefined,
        nik: g.nik ?? undefined,
        birth_year: g.birth_year != null ? String(g.birth_year) : undefined,
        phone: g.phone ?? undefined,
        education: g.education ?? undefined,
        occupation: g.occupation ?? undefined,
        income_range: g.income_range ?? undefined,
        address: g.address ?? undefined,
      }
    }
    form.setFieldsValue({ guardian_fields: shape })
  }, [open, student, guardiansQuery.data, form])

  const handleFinish = (values: StudentFormShape) => {
    onSubmit({
      ...values,
      birth_date: values.birth_date ? values.birth_date.format('YYYY-MM-DD') : undefined,
      admitted_at: values.admitted_at ? values.admitted_at.format('YYYY-MM-DD') : undefined,
      guardians: collectGuardians(values.guardian_fields),
    })
  }

  /** Field form di dalam blok Collapse: name={['guardian_fields', relation, field]} */
  function guardianBlock(relation: GuardianRelation, noun: string) {
    const name = (field: GuardianFieldKey) => ['guardian_fields', relation, field] as const
    return (
      <Row gutter={16}>
        <Col xs={24} sm={12}>
          <Form.Item name={[...name('name')]} label="Nama">
            <Input placeholder={`Nama ${noun}`} maxLength={120} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item
            name={[...name('nik')]}
            label="NIK"
            rules={[{ pattern: /^[\d\s]{0,20}$/, message: 'NIK hanya angka' }]}
          >
            <Input placeholder="NIK (opsional)" maxLength={20} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item
            name={[...name('birth_year')]}
            label="Tahun Lahir"
            rules={[{ pattern: /^\d{0,4}$/, message: 'Tahun 4 digit' }]}
          >
            <Input placeholder="Contoh: 1980" maxLength={4} inputMode="numeric" />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item
            name={[...name('phone')]}
            label="No. HP"
            rules={[{ pattern: /^[\d+\-\s]{0,20}$/, message: 'Format nomor tidak valid' }]}
          >
            <Input placeholder="08xxxxxxxxxx" maxLength={20} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item name={[...name('education')]} label="Pendidikan">
            <Select placeholder="Pilih" allowClear options={EDUCATION_OPTIONS} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item name={[...name('occupation')]} label="Pekerjaan">
            <Input placeholder="Contoh: Petani" maxLength={60} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item name={[...name('income_range')]} label="Penghasilan / bulan">
            <Select placeholder="Pilih" allowClear options={INCOME_OPTIONS} />
          </Form.Item>
        </Col>
        <Col span={24}>
          <Form.Item name={[...name('address')]} label="Alamat">
            <Input.TextArea rows={2} placeholder="Kosongkan bila sama dengan alamat santri" maxLength={300} />
          </Form.Item>
        </Col>
      </Row>
    )
  }

  return (
    <AppModal
      title={student ? 'Edit Santri' : 'Tambah Santri'}
      subtitle={student ? 'Perbarui data santri' : 'Data lengkap santri baru'}
      icon={<UserOutlined />}
      open={open}
      onCancel={onCancel}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      width={680}
      destroyOnHidden
    >
      <Form<StudentFormShape>
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        disabled={submitting}
      >
        <Row gutter={16}>
          <SectionTitle>Data Pribadi</SectionTitle>

          <Col span={24}>
            <Form.Item
              name="name"
              label="Nama Lengkap"
              rules={[{ required: true, message: 'Nama wajib diisi' }]}
            >
              <Input placeholder="Nama santri" maxLength={120} />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item name="nickname" label="Nama Panggilan">
              <Input placeholder="Nama panggilan" maxLength={60} />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item
              name="registration_code"
              label="Kode Registrasi"
              rules={[
                { required: true, message: 'Kode pendaftaran wajib diisi' },
                {
                  // Validasi lokal terhadap daftar cached — tanpa query DB per ketikan.
                  // Batas akhir tetap constraint unique di DB (students_registration_code_active_unique).
                  validator: (_, value: string) => {
                    if (!value) return Promise.resolve()
                    const codes = existingCodesQuery.data ?? []
                    const isOwn = student ? value === student.registration_code : false
                    if (!isOwn && codes.includes(value)) {
                      return Promise.reject(new Error('Kode sudah digunakan santri lain'))
                    }
                    return Promise.resolve()
                  },
                },
              ]}
            >
              <Input
                placeholder="Contoh: REG-A2B9-K7XM (terisi otomatis)"
                maxLength={40}
                addonAfter={
                  <Button
                    type="text"
                    size="small"
                    icon={<ReloadOutlined />}
                    onClick={handleRegenerateCode}
                  >
                    Acak
                  </Button>
                }
              />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item
              name="nisn"
              label="NISN"
              rules={[{ pattern: /^\d{0,20}$/, message: 'NISN hanya boleh berisi angka' }]}
            >
              <Input placeholder="Nomor Induk Siswa Nasional" maxLength={20} />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item name="nis" label="NIS">
              <Input placeholder="Nomor Induk Siswa" maxLength={20} />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item
              name="nik"
              label="NIK"
              rules={[{ pattern: /^\d{0,16}$/, message: 'NIK hanya boleh 16 digit angka' }]}
            >
              <Input placeholder="NIK sesuai KK" maxLength={16} />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item
              name="phone"
              label="No. HP"
              rules={[{ pattern: /^[\d+\-\s]{0,20}$/, message: 'Format nomor tidak valid' }]}
            >
              <Input placeholder="08xxxxxxxxxx" maxLength={20} />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item name="gender" label="Jenis Kelamin">
              <Select
                placeholder="Pilih"
                allowClear
                options={[
                  { value: 'L', label: 'Laki-laki' },
                  { value: 'P', label: 'Perempuan' },
                ]}
              />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item name="birth_date" label="Tanggal Lahir">
              <DatePicker style={{ width: '100%' }} format="DD MMMM YYYY" />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item name="birth_place" label="Tempat Lahir">
              <Input placeholder="Contoh: Bogor" maxLength={60} />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item name="religion" label="Agama">
              <Select placeholder="Pilih" allowClear options={RELIGION_OPTIONS} />
            </Form.Item>
          </Col>

          <SectionTitle>Penempatan</SectionTitle>

          <ClassField
            form={form}
            loading={classesQuery.isPending}
            classes={(classesQuery.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
          />

          <Col xs={24} sm={12}>
            <Form.Item name="dorm_id" label="Asrama">
              <Select
                placeholder="Pilih asrama (opsional)"
                allowClear
                loading={dormsQuery.isPending}
                options={(dormsQuery.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
                showSearch
                optionFilterProp="label"
              />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item
              name="status"
              label="Status"
              rules={[{ required: true, message: 'Status wajib dipilih' }]}
            >
              <Select options={STATUS_OPTIONS} />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item name="wafa_level" label="Tingkat Wafa">
              <Select
                placeholder="Pilih tingkat (opsional)"
                allowClear
                options={WAFA_LEVEL_OPTIONS}
              />
            </Form.Item>
          </Col>

          <SectionTitle>Kontak Utama (WA & Portal)</SectionTitle>

          <Col xs={24} sm={12}>
            <Form.Item name="guardian_name" label="Nama Wali">
              <Input placeholder="Nama orang tua / wali" maxLength={120} />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item name="guardian_relation" label="Hubungan Wali">
              <Select
                placeholder="Pilih"
                allowClear
                options={GUARDIAN_RELATION_OPTIONS}
              />
            </Form.Item>
          </Col>

          <SectionTitle>Orang Tua</SectionTitle>

          <Col span={24}>
            <Collapse
              ghost
              items={GUARDIAN_BLOCKS.map(({ relation, label, noun }) => ({
                key: relation,
                label,
                // forceRender agar nilai field tetap terkirim walau blok tak dibuka
                forceRender: true,
                children: guardianBlock(relation, noun),
              }))}
            />
          </Col>

          <SectionTitle>Data Lainnya</SectionTitle>

          <Col span={24}>
            <Collapse
              ghost
              items={[
                {
                  key: 'extra',
                  label: 'Data lengkap (KK, sekolah asal, dll.)',
                  forceRender: true,
                  children: (
                    <Row gutter={16}>
                      <Col xs={24} sm={12}>
                        <Form.Item
                          name="kk_number"
                          label="No. KK"
                          rules={[{ pattern: /^\d{0,16}$/, message: 'No. KK hanya boleh 16 digit angka' }]}
                        >
                          <Input placeholder="Nomor Kartu Keluarga" maxLength={16} />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={12}>
                        <Form.Item name="child_status" label="Status Anak">
                          <Select placeholder="Pilih" allowClear options={CHILD_STATUS_OPTIONS} />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={12}>
                        <Form.Item name="child_number" label="Anak Ke">
                          <InputNumber
                            style={{ width: '100%' }}
                            min={1}
                            max={50}
                            placeholder="Contoh: 2"
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={12}>
                        <Form.Item name="siblings_count" label="Jumlah Saudara">
                          <InputNumber
                            style={{ width: '100%' }}
                            min={0}
                            max={50}
                            placeholder="Contoh: 3"
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={12}>
                        <Form.Item
                          name="home_phone"
                          label="Telepon Rumah"
                          rules={[{ pattern: /^[\d+\-\s]{0,20}$/, message: 'Format nomor tidak valid' }]}
                        >
                          <Input placeholder="0331xxxxxxx" maxLength={20} />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={12}>
                        <Form.Item name="uniform_size" label="Ukuran Seragam">
                          <Select placeholder="Pilih" allowClear options={UNIFORM_SIZE_OPTIONS} />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={12}>
                        <Form.Item name="origin_school" label="Sekolah Asal">
                          <Input placeholder="Contoh: SDN 1 Tanggul" maxLength={120} />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={12}>
                        <Form.Item name="origin_graduation_year" label="Tahun Lulus Sekolah Asal">
                          <InputNumber
                            style={{ width: '100%' }}
                            min={1980}
                            max={2200}
                            placeholder="Contoh: 2024"
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={12}>
                        <Form.Item name="admitted_at" label="Tanggal Diterima">
                          <DatePicker style={{ width: '100%' }} format="DD MMMM YYYY" />
                        </Form.Item>
                      </Col>
                    </Row>
                  ),
                },
              ]}
            />
          </Col>

          <Col span={24}>
            <Form.Item name="address" label="Alamat">
              <Input.TextArea rows={2} placeholder="Alamat lengkap" maxLength={300} />
            </Form.Item>
          </Col>

          <Col span={24}>
            <Form.Item name="tags" label="Label">
              <Select
                mode="tags"
                placeholder="Ketik tag lalu Enter (contoh: hafizh, ukhuwah)"
                tokenSeparators={[',']}
                open={false}
              />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </AppModal>
  )
}
