import { useEffect, useMemo, useState } from 'react'
import {
  App,
  Button,
  Checkbox,
  DatePicker,
  Form,
  Grid,
  Input,
  InputNumber,
  Segmented,
  Select,
  Space,
  Tabs,
  Tag,
  Upload,
  theme,
} from 'antd'
import { LoadingOutlined, ReadOutlined, TagsOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { compressImage } from '../../../shared/utils/imageCompress'
import type { Employee, EmployeeFormValues, Gender } from '../types'
import { EMPLOYEE_CATEGORY_FALLBACK, EMPLOYEE_EMPLOYMENT_LABEL, WORK_DAYS } from '../types'
import { nbmExists } from '../api'
import { useEmployeeCategories } from '../hooks'
import { CategoryManagerModal } from './CategoryManagerModal'

interface EmployeeFormProps {
  open: boolean
  teacher: Employee | null
  submitting: boolean
  onCancel: () => void
  onSubmit: (values: EmployeeFormValues) => void
}

interface FormState extends Omit<EmployeeFormValues, 'join_date' | 'birth_date'> {
  join_date?: Dayjs
  birth_date?: Dayjs
}

type TabKey = 'identity' | 'employment' | 'presence'

const STATUS_OPTIONS = [
  { value: 'active', label: 'Aktif' },
  { value: 'inactive', label: 'Nonaktif' },
  { value: 'on_leave', label: 'Cuti' },
]

const EDUCATION_OPTIONS = ['SMA', 'D1', 'D2', 'D3', 'S1', 'S2', 'S3'].map((v) => ({
  value: v,
  label: v === 'SMA' ? 'SMA/Sederajat' : v,
}))

// Kelengkapan tidak menghitung nilai default (status, tipe, status
// kepegawaian, hari kerja) supaya form baru mulai dari 0%.
const PROGRESS_FIELDS = [
  'name',
  'nbm',
  'subject',
  'gender',
  'phone',
  'email',
  'join_date',
  'nik',
  'birth_place',
  'birth_date',
  'last_education',
  'major',
  'graduation_year',
  'fingerspot_name',
  'rfid_no',
] as const

const IDENTITY_KEYS = [
  'nbm',
  'nik',
  'gender',
  'nip',
  'nuptk',
  'religion',
  'birth_place',
  'birth_date',
  'marital_status',
  'phone',
  'email',
] as const

const EMPLOYMENT_KEYS = [
  'subject',
  'employee_category',
  'employment_status',
  'status',
  'join_date',
  'teaching_hours',
  'last_education',
  'major',
  'graduation_year',
] as const

const PRESENCE_KEYS = ['fingerspot_name', 'rfid_no', 'work_days', 'notes'] as const

const FIELD_TAB: Record<string, TabKey> = {
  nbm: 'identity',
  nik: 'identity',
  gender: 'identity',
  nip: 'identity',
  nuptk: 'identity',
  religion: 'identity',
  birth_place: 'identity',
  birth_date: 'identity',
  marital_status: 'identity',
  phone: 'identity',
  email: 'identity',
  ktp_address: 'identity',
  address: 'identity',
  subject: 'employment',
  employee_category: 'employment',
  employment_status: 'employment',
  status: 'employment',
  join_date: 'employment',
  teaching_hours: 'employment',
  last_education: 'employment',
  major: 'employment',
  graduation_year: 'employment',
  fingerspot_name: 'presence',
  rfid_no: 'presence',
  work_days: 'presence',
  notes: 'presence',
}

function isFilled(value: unknown) {
  if (Array.isArray(value)) return value.length > 0
  return value !== undefined && value !== null && value !== ''
}

// Grid tiga kolom di desktop xl, dua di tablet, satu di ponsel
const GRID_THREE: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))',
  columnGap: 12,
}
const GRID_CONTACT: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))',
  columnGap: 12,
}

/** Segmented gender: kirim '' saat kosong agar rc-segmented tidak memilih opsi pertama diam-diam */
function GenderSegmented({
  value,
  onChange,
}: {
  value?: Gender
  onChange?: (value: Gender) => void
}) {
  return (
    <Segmented
      block
      value={value ?? ''}
      onChange={(next) => onChange?.(next as Gender)}
      options={[
        { value: 'L', label: 'Laki-laki' },
        { value: 'P', label: 'Perempuan' },
      ]}
    />
  )
}

/** Chips hari kerja — nilai Form: string[] terurut sesuai WORK_DAYS */
function WorkDaysChips({
  value,
  onChange,
}: {
  value?: string[]
  onChange?: (v: string[]) => void
}) {
  const selected = value ?? [...WORK_DAYS]
  return (
    <Space size={4} wrap>
      {WORK_DAYS.map((d) => {
        const on = selected.includes(d)
        return (
          <Tag.CheckableTag
            key={d}
            checked={on}
            style={{ paddingInline: 10 }}
            onChange={() => {
              const next = on ? selected.filter((x) => x !== d) : [...selected, d]
              onChange?.(WORK_DAYS.filter((x) => next.includes(x)))
            }}
          >
            {d.slice(0, 3)}
          </Tag.CheckableTag>
        )
      })}
    </Space>
  )
}

export function EmployeeForm({ open, teacher, submitting, onCancel, onSubmit }: EmployeeFormProps) {
  const { token } = theme.useToken()
  const { message } = App.useApp()
  const screens = Grid.useBreakpoint()
  const isDesktop = screens.md !== false
  const [form] = Form.useForm<FormState>()
  const [photo, setPhoto] = useState<string | undefined>()
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [activeTab, setActiveTab] = useState<TabKey>('identity')
  const [sameAddress, setSameAddress] = useState(true)
  const categoriesQuery = useEmployeeCategories()
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false)
  const categoryOptions = (categoriesQuery.data?.length ? categoriesQuery.data : EMPLOYEE_CATEGORY_FALLBACK)
    .filter((c) => c.is_active || c.key === teacher?.employee_category)
    .map((c) => ({ value: c.key, label: c.label }))

  const sameAddressDefault =
    !teacher || (!!teacher.ktp_address && teacher.ktp_address === teacher.address)

  // Foto, tab aktif, dan checkbox alamat di-reset saat modal dibuka untuk guru
  // berbeda / mode tambah — pola penyesuaian state saat render (bukan effect)
  const [prevKey, setPrevKey] = useState<{ open: boolean; teacherId?: string }>({ open: false })
  if (open !== prevKey.open || (teacher?.id ?? undefined) !== prevKey.teacherId) {
    setPrevKey({ open, teacherId: teacher?.id ?? undefined })
    if (open) {
      setPhoto(teacher?.photo_url ?? undefined)
      setActiveTab('identity')
      setSameAddress(sameAddressDefault)
    }
  }

  useEffect(() => {
    if (!open) return
    if (teacher) {
      form.setFieldsValue({
        name: teacher.name,
        nbm: teacher.nbm ?? undefined,
        subject: teacher.subject ?? undefined,
        gender: teacher.gender ?? undefined,
        phone: teacher.phone ?? undefined,
        email: teacher.email ?? undefined,
        status: teacher.status,
        join_date: teacher.join_date ? dayjs(teacher.join_date) : undefined,
        nik: teacher.nik ?? undefined,
        nip: teacher.nip ?? undefined,
        nuptk: teacher.nuptk ?? undefined,
        notes: teacher.notes ?? undefined,
        address: teacher.address ?? undefined,
        employment_status: teacher.employment_status ?? 'GTY',
        type: teacher.type ?? 'guru',
        birth_place: teacher.birth_place ?? undefined,
        birth_date: teacher.birth_date ? dayjs(teacher.birth_date) : undefined,
        teaching_hours: teacher.teaching_hours ?? undefined,
        last_education: teacher.last_education ?? undefined,
        major: teacher.major ?? undefined,
        graduation_year: teacher.graduation_year ?? undefined,
        work_days: teacher.work_days ?? [...WORK_DAYS],
        fingerspot_name: teacher.fingerspot_name ?? undefined,
        employee_category: teacher.employee_category ?? undefined,
        religion: teacher.religion ?? undefined,
        marital_status: teacher.marital_status ?? undefined,
        ktp_address: teacher.ktp_address ?? undefined,
        rfid_no: teacher.rfid_no ?? undefined,
      })
    } else {
      form.resetFields()
      form.setFieldsValue({ status: 'active', employment_status: 'GTY', type: 'guru', work_days: [...WORK_DAYS] })
    }
  }, [open, teacher, form])

  const values = Form.useWatch([], form)
  const addressFilled = isFilled(values?.ktp_address) || isFilled(values?.address)

  const completeness = useMemo(() => {
    const filled =
      PROGRESS_FIELDS.filter((f) => isFilled(values?.[f])).length +
      (isFilled(values?.ktp_address) || isFilled(values?.address) ? 1 : 0)
    return Math.round((filled / (PROGRESS_FIELDS.length + 1)) * 100)
  }, [values])

  const identityFilled = IDENTITY_KEYS.filter((f) => isFilled(values?.[f])).length + (addressFilled ? 1 : 0)
  const employmentFilled = EMPLOYMENT_KEYS.filter((f) => isFilled(values?.[f])).length
  const presenceFilled = PRESENCE_KEYS.filter((f) => isFilled(values?.[f])).length

  const handlePhoto = async (file: File) => {
    setUploadingPhoto(true)
    try {
      setPhoto(await compressImage(file))
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Foto tidak dapat diproses')
    } finally {
      setUploadingPhoto(false)
    }
    return false // cegah upload otomatis antd
  }

  const handleFinish = (values: FormState) => {
    onSubmit({
      ...values,
      address: sameAddress ? values.ktp_address : values.address,
      photo_url: photo,
      join_date: values.join_date ? values.join_date.format('YYYY-MM-DD') : undefined,
      birth_date: values.birth_date ? values.birth_date.format('YYYY-MM-DD') : undefined,
    })
  }

  const countStyle = (active: boolean): React.CSSProperties => ({
    fontSize: 11.5,
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    color: active ? token.colorPrimary : token.colorTextTertiary,
  })

  const tabLabel = (key: TabKey, title: string, short: string, filled: number, total: number) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      {isDesktop ? title : short}
      {isDesktop && <span style={countStyle(activeTab === key)}>{filled}/{total}</span>}
    </span>
  )

  const sectionHeading: React.CSSProperties = {
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    color: token.colorTextTertiary,
  }

  const photoDisabled = submitting || uploadingPhoto

  const photoBlock = (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, flexShrink: 0 }}>
      <Upload
        accept="image/*"
        showUploadList={false}
        beforeUpload={handlePhoto}
        disabled={photoDisabled}
      >
        <button
          type="button"
          aria-label={photo ? 'Ganti foto pegawai' : 'Pilih foto pegawai'}
          disabled={photoDisabled}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 4,
            padding: 0,
            border: 0,
            background: 'transparent',
            cursor: photoDisabled ? 'not-allowed' : 'pointer',
            fontFamily: 'inherit',
          }}
        >
          <span
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              border: photo ? 'none' : `1px solid ${token.colorPrimaryBorder}`,
              background: token.colorPrimaryBg,
              color: token.colorPrimary,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              flexShrink: 0,
              fontSize: 20,
              fontWeight: 600,
            }}
          >
            {uploadingPhoto ? (
              <LoadingOutlined spin />
            ) : photo ? (
              <img
                src={photo}
                alt="Foto pegawai"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              values?.name?.trim().charAt(0).toUpperCase() || '?'
            )}
          </span>
          <span
            style={{
              fontSize: 12,
              fontWeight: 500,
              color: token.colorPrimary,
              lineHeight: '16px',
              whiteSpace: 'nowrap',
            }}
          >
            {photo ? 'Ganti foto' : 'Pilih foto'}
          </span>
        </button>
      </Upload>
      {photo && (
        <Button
          type="link"
          danger
          size="small"
          disabled={submitting}
          aria-label="Hapus foto pegawai"
          style={{ height: 28, paddingInline: 4, fontSize: 12 }}
          onClick={() => setPhoto(undefined)}
        >
          Hapus
        </Button>
      )}
    </div>
  )

  const topGrid: React.CSSProperties = isDesktop
    ? {
        display: 'grid',
        gridTemplateColumns: 'auto minmax(200px, 1fr) 340px',
        columnGap: 16,
        alignItems: 'center',
        marginBottom: 12,
      }
    : {
        display: 'grid',
        gridTemplateColumns: 'auto 1fr',
        columnGap: 14,
        rowGap: 10,
        alignItems: 'center',
        marginBottom: 12,
      }

  const tabItems = [
    {
      key: 'identity',
      forceRender: true,
      label: tabLabel('identity', 'Identitas & Kontak', 'Identitas', identityFilled, IDENTITY_KEYS.length + 1),
      children: (
        <>
          <div style={GRID_THREE}>
            <Form.Item
              name="nbm"
              label="NBM"
              rules={[
                {
                  validator: async (_, value: string) => {
                    if (!value) return
                    const exists = await nbmExists(value, teacher?.id)
                    if (exists) throw new Error('NBM sudah digunakan guru lain')
                  },
                },
              ]}
            >
              <Input placeholder="Nomor Induk Madrasah" maxLength={40} />
            </Form.Item>

            <Form.Item
              name="nik"
              label="NIK"
              rules={[{ pattern: /^\d{0,20}$/, message: 'NIK hanya angka' }]}
            >
              <Input maxLength={20} placeholder="16 digit angka" />
            </Form.Item>

            <Form.Item name="gender" label="Jenis Kelamin">
              <GenderSegmented />
            </Form.Item>

            <Form.Item
              name="nip"
              label="NIP"
              rules={[{ pattern: /^\d{0,30}$/, message: 'NIP hanya angka' }]}
            >
              <Input maxLength={30} placeholder="NIP" />
            </Form.Item>

            <Form.Item name="nuptk" label="NUPTK">
              <Input maxLength={30} placeholder="NUPTK" />
            </Form.Item>

            <Form.Item name="religion" label="Agama">
              <Select
                allowClear
                placeholder="Pilih agama"
                options={['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'].map((v) => ({
                  value: v,
                  label: v,
                }))}
              />
            </Form.Item>

            <Form.Item name="birth_place" label="Tempat Lahir">
              <Input placeholder="Kota lahir" maxLength={80} />
            </Form.Item>

            <Form.Item name="birth_date" label="Tanggal Lahir">
              <DatePicker style={{ width: '100%' }} format="DD-MM-YYYY" />
            </Form.Item>

            <Form.Item name="marital_status" label="Status Nikah">
              <Select
                allowClear
                placeholder="Pilih status"
                options={['Belum Menikah', 'Menikah', 'Janda', 'Duda'].map((v) => ({
                  value: v,
                  label: v,
                }))}
              />
            </Form.Item>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 10,
              margin: '8px 0 12px',
            }}
          >
            <span style={sectionHeading}>Kontak & Alamat</span>
            <span
              aria-hidden
              style={{ flex: '1 1 40px', height: 1, background: token.colorBorderSecondary }}
            />
            <Checkbox checked={sameAddress} onChange={(e) => setSameAddress(e.target.checked)}>
              Alamat domisili sama dengan KTP
            </Checkbox>
          </div>

          <div style={GRID_CONTACT}>
            <Form.Item
              name="phone"
              label="No. HP / WhatsApp"
              rules={[{ pattern: /^[\d+\-\s]{0,20}$/, message: 'Format nomor tidak valid' }]}
            >
              <Input placeholder="08xxxxxxxxxx" maxLength={20} />
            </Form.Item>

            <Form.Item
              name="email"
              label="Email"
              rules={[{ type: 'email', message: 'Format email tidak valid' }]}
            >
              <Input placeholder="guru@contoh.com" maxLength={120} />
            </Form.Item>
          </div>

          <Form.Item
            name="ktp_address"
            label={sameAddress ? 'Alamat KTP & Domisili' : 'Alamat KTP'}
            style={{ marginBottom: sameAddress ? 0 : 16 }}
          >
            <Input.TextArea rows={2} placeholder="Alamat lengkap sesuai KTP" maxLength={300} />
          </Form.Item>

          {!sameAddress && (
            <Form.Item name="address" label="Alamat Domisili" style={{ marginBottom: 0 }}>
              <Input.TextArea rows={2} placeholder="Alamat domisili saat ini" maxLength={300} />
            </Form.Item>
          )}
        </>
      ),
    },
    {
      key: 'employment',
      forceRender: true,
      label: tabLabel('employment', 'Kepegawaian & Pendidikan', 'Kepegawaian', employmentFilled, EMPLOYMENT_KEYS.length),
      children: (
        <div style={GRID_THREE}>
          <Form.Item name="subject" label="Mata Pelajaran">
            <Input placeholder="Contoh: Matematika" maxLength={100} />
          </Form.Item>

          <Form.Item name="employee_category" label="Kategori Pegawai">
            <Select
              allowClear
              placeholder="Pilih kategori pegawai"
              options={categoryOptions}
              dropdownRender={(menu) => (
                <>
                  {menu}
                  <div style={{ borderTop: `1px solid var(--ant-color-border-secondary)`, paddingTop: 6, marginTop: 6 }}>
                    <Button
                      type="link"
                      size="small"
                      icon={<TagsOutlined />}
                      style={{ paddingInline: 4 }}
                      onClick={(e) => {
                        e.preventDefault()
                        setCategoryManagerOpen(true)
                      }}
                    >
                      Kelola kategori
                    </Button>
                  </div>
                </>
              )}
            />
          </Form.Item>

          <Form.Item name="employment_status" label="Status Kepegawaian">
            <Select
              options={Object.entries(EMPLOYEE_EMPLOYMENT_LABEL).map(([value, label]) => ({
                value,
                label,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="status"
            label="Status Aktif"
            rules={[{ required: true, message: 'Status wajib dipilih' }]}
          >
            <Select options={STATUS_OPTIONS} />
          </Form.Item>

          <Form.Item name="join_date" label="Tanggal Bergabung">
            <DatePicker style={{ width: '100%' }} format="DD-MM-YYYY" />
          </Form.Item>

          <Form.Item name="teaching_hours" label="Jam Mengajar">
            <InputNumber
              min={0}
              max={60}
              style={{ width: '100%' }}
              placeholder="0"
              addonAfter="jam / minggu"
            />
          </Form.Item>

          <Form.Item name="last_education" label="Tingkat Pendidikan">
            <Select options={EDUCATION_OPTIONS} allowClear placeholder="Pilih tingkat" />
          </Form.Item>

          <Form.Item name="graduation_year" label="Tahun Lulus">
            <InputNumber min={1950} max={2100} style={{ width: '100%' }} placeholder="Tahun" />
          </Form.Item>

          <Form.Item name="major" label="Jurusan / Program Studi">
            <Input placeholder="Contoh: Pendidikan Bahasa Inggris" maxLength={120} />
          </Form.Item>
        </div>
      ),
    },
    {
      key: 'presence',
      forceRender: true,
      label: tabLabel('presence', 'Presensi & Catatan', 'Presensi', presenceFilled, PRESENCE_KEYS.length),
      children: (
        <>
          <div style={GRID_CONTACT}>
            <Form.Item name="fingerspot_name" label="Nama di Fingerspot">
              <Input placeholder="Sesuai mesin absensi" maxLength={120} />
            </Form.Item>

            <Form.Item name="rfid_no" label="No. RFID / Kartu">
              <Input placeholder="Nomor kartu presensi" maxLength={60} />
            </Form.Item>
          </div>

          <Form.Item name="work_days" label="Hari Kerja Aktif">
            <WorkDaysChips />
          </Form.Item>

          <Form.Item name="notes" label="Catatan Internal" style={{ marginBottom: 0 }}>
            <Input.TextArea rows={2} placeholder="Informasi tambahan" maxLength={500} />
          </Form.Item>
        </>
      ),
    },
  ]

  return (
    <>
      <AppModal
        title={teacher ? 'Ubah Pegawai' : 'Tambah Pegawai'}
        subtitle={
          teacher ? 'Perbarui data guru, pengabdian, atau karyawan' : 'Data pengajar, musyrif, dan staf'
        }
        icon={<ReadOutlined />}
        headerExtra={
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '4px 10px',
              borderRadius: 999,
              border: `1px solid ${token.colorBorderSecondary}`,
              background: token.colorBgContainer,
              color: token.colorTextSecondary,
              fontSize: 12,
              fontWeight: 500,
              whiteSpace: 'nowrap',
            }}
          >
            <span
              aria-hidden
              style={{
                width: 44,
                height: 4,
                borderRadius: 999,
                background: token.colorBorder,
                overflow: 'hidden',
              }}
            >
              <span
                style={{
                  display: 'block',
                  width: `${completeness}%`,
                  height: '100%',
                  background: token.colorPrimary,
                }}
              />
            </span>
            <span style={{ color: token.colorText, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
              {isDesktop ? `${completeness}% Lengkap` : `${completeness}%`}
            </span>
          </span>
        }
        open={open}
        onCancel={onCancel}
        size="xl"
        destroyOnHidden
        footer={
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
              Wajib diisi: Nama Lengkap & Status Aktif
            </span>
            <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
              <Button onClick={() => onCancel()}>Batal</Button>
              <Button
                type="primary"
                loading={submitting || uploadingPhoto}
                onClick={() => form.submit()}
              >
                Simpan
              </Button>
            </div>
          </div>
        }
      >
        <Form<FormState>
          form={form}
          layout="vertical"
          onFinish={handleFinish}
          onFinishFailed={({ errorFields }) => {
            const first = errorFields.find((field) => FIELD_TAB[String(field.name[0] ?? '')])
            if (first) setActiveTab(FIELD_TAB[String(first.name[0])])
          }}
          disabled={submitting}
        >
          {/* ── Data inti ─────────────────────────────────────── */}
          <div style={topGrid}>
            {photoBlock}
            <Form.Item
              name="name"
              label="Nama Lengkap"
              rules={[{ required: true, message: 'Nama wajib diisi' }]}
              style={{ marginBottom: 0 }}
            >
              <Input placeholder="Nama lengkap dengan gelar" maxLength={120} />
            </Form.Item>
            <Form.Item
              name="type"
              label="Tipe Tugas"
              style={isDesktop ? { marginBottom: 0 } : { gridColumn: '1 / -1', marginBottom: 0 }}
            >
              <Segmented
                block
                options={[
                  { value: 'guru', label: <span style={{ fontSize: 13 }}>Guru</span> },
                  { value: 'pengabdian', label: <span style={{ fontSize: 13 }}>Pengabdian</span> },
                  { value: 'karyawan', label: <span style={{ fontSize: 13 }}>Karyawan</span> },
                ]}
              />
            </Form.Item>
          </div>

          <Tabs
            activeKey={activeTab}
            onChange={(key) => setActiveTab(key as TabKey)}
            items={tabItems}
            tabBarGutter={24}
            tabBarStyle={{ marginBottom: 12 }}
          />
        </Form>
      </AppModal>
      <CategoryManagerModal open={categoryManagerOpen} onClose={() => setCategoryManagerOpen(false)} />
    </>
  )
}
