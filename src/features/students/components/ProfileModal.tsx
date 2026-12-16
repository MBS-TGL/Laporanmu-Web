import { App, Form, Input, Select } from 'antd'
import { UserOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import type { SchoolLevel } from '../../../shared/utils/schoolLevel'
import { ALUMNI_STATUS_META, alumniStatusOptions } from '../tracerTypes'
import { useSaveAlumniProfile } from '../tracerHooks'
import type { AlumniProfile, AlumniStatus } from '../tracerTypes'

interface ProfileModalProps {
  open: boolean
  onClose: () => void
  alum: {
    id: string
    name: string
    graduation_year: number | null
    level: SchoolLevel | null
  } | null
  profile: AlumniProfile | null
}

interface FormValues {
  current_status: AlumniStatus
  institution?: string
  program?: string
  city?: string
  phone?: string
  email?: string
  note?: string
}

/**
 * Isi/ubah profil alumni dari sisi staf (tanpa menunggu angket).
 *
 * Form dimiliki `ProfileForm` dan di-`key` per alumni: instance `Form.useForm`
 * menyimpan nilai lama walau di-remount, jadi tiap alumni harus punya form
 * sendiri. Ini juga menghindari `setState` di dalam effect untuk mengisi
 * nilai awal.
 */
export function ProfileModal({ open, onClose, alum, profile }: ProfileModalProps) {
  if (!alum) return null
  return (
    <ProfileForm
      key={alum.id}
      open={open}
      onClose={onClose}
      alum={alum}
      profile={profile}
    />
  )
}

type ProfileFormProps = Omit<ProfileModalProps, 'alum' | 'profile'> & {
  alum: {
    id: string
    name: string
    graduation_year: number | null
    level: SchoolLevel | null
  }
  profile: AlumniProfile | null
}

function ProfileForm({ open, onClose, alum, profile }: ProfileFormProps) {
  const { message } = App.useApp()
  const [form] = Form.useForm<FormValues>()
  const save = useSaveAlumniProfile()
  const defaultStatus: AlumniStatus =
    profile?.current_status ?? (alum.level === 'SMP' ? 'schooling' : 'studying')
  const status = Form.useWatch('current_status', form) ?? defaultStatus
  const statusOptions = alumniStatusOptions(alum.level)
  const optionsWithCurrent =
    profile && !statusOptions.some((option) => option.value === profile.current_status)
      ? [
          ...statusOptions,
          {
            value: profile.current_status,
            label: ALUMNI_STATUS_META[profile.current_status]?.label ?? profile.current_status,
          },
        ]
      : statusOptions

  const submit = async () => {
    const values = await form.validateFields()
    try {
      await save.mutateAsync({
        studentId: alum.id,
        values: {
          ...values,
          // Tahun lulus disalin dari santri agar rekap per angkatan konsisten;
          // profil tidak menyimpan tahun sendiri di form.
          graduation_year: profile?.graduation_year ?? alum.graduation_year,
        },
      })
      message.success('Profil alumni tersimpan')
      onClose()
    } catch (err) {
      message.error((err as Error).message)
    }
  }

  // Label field menyesuaikan status: "Kampus" untuk kuliah, "Usaha" untuk
  // wirausaha — satu form, tanpa cabang komponen.
  const institutionLabel =
    status === 'studying'
      ? 'Kampus'
      : status === 'schooling'
        ? 'Sekolah lanjutan'
        : status === 'entrepreneur'
          ? 'Usaha'
          : 'Tempat kerja'
  const programLabel =
    status === 'studying' ? 'Program studi' : status === 'schooling' ? 'Kelas / jurusan' : 'Bidang'

  return (
    <AppModal
      open={open}
      onCancel={onClose}
      onOk={submit}
      okText="Simpan"
      confirmLoading={save.isPending}
      title="Profil alumni"
      subtitle={alum.name}
      icon={<UserOutlined />}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          current_status: defaultStatus,
          institution: profile?.institution ?? '',
          program: profile?.program ?? '',
          city: profile?.city ?? '',
          phone: profile?.phone ?? '',
          email: profile?.email ?? '',
          note: profile?.note ?? '',
        }}
      >
        <Form.Item
          name="current_status"
          label="Kegiatan sekarang"
          rules={[{ required: true, message: 'Pilih kegiatan' }]}
        >
          <Select options={optionsWithCurrent} />
        </Form.Item>
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: '1fr 1fr' }}>
          <Form.Item name="institution" label={institutionLabel}>
            <Input placeholder="Nama institusi" maxLength={120} />
          </Form.Item>
          <Form.Item name="program" label={programLabel}>
            <Input placeholder="Jurusan / bidang" maxLength={120} />
          </Form.Item>
        </div>
        <Form.Item name="city" label="Kota domisili">
          <Input placeholder="Kota" maxLength={80} />
        </Form.Item>
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: '1fr 1fr' }}>
          <Form.Item
            name="phone"
            label="WhatsApp"
            rules={[
              {
                pattern: /^(\+?62|0)[0-9]{8,13}$/,
                message: 'Gunakan format 08xx atau 62xx',
              },
            ]}
          >
            <Input placeholder="08xxxxxxxxxx" maxLength={16} />
          </Form.Item>
          <Form.Item
            name="email"
            label="Email"
            rules={[{ type: 'email', message: 'Format email tidak valid' }]}
          >
            <Input placeholder="nama@email.com" maxLength={120} />
          </Form.Item>
        </div>
        <Form.Item name="note" label="Catatan">
          <Input.TextArea rows={2} maxLength={300} showCount />
        </Form.Item>
      </Form>
    </AppModal>
  )
}
