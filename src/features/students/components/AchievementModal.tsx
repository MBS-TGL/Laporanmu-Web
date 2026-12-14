import { useState, type ReactNode } from 'react'
import { App, AutoComplete, Button, DatePicker, Form, Grid, Input, Segmented, Select, Upload, theme } from 'antd'
import { EditOutlined, PlusOutlined, TeamOutlined, UploadOutlined, UserOutlined } from '@ant-design/icons'
import type { RcFile, UploadFile } from 'antd/es/upload/interface'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import {
  ACHIEVEMENT_CATEGORY_META,
  ACHIEVEMENT_LEVEL_LABEL,
  ACHIEVEMENT_TYPE_OPTIONS,
} from '../achievementMeta'
import { attachmentName, uploadAchievementFile, validateAchievementFile } from '../achievementFile'

export interface AchievementFormValue {
  title: string
  category: string
  achievement_type: string | null
  level: string | null
  rank: string | null
  achieved_at: string
  organizer: string | null
  attachment_url: string | null
  note: string | null
}

export type AchievementEntryMode = 'single' | 'group'

interface AchievementModalProps {
  saving: boolean
  onClose: () => void
  onSubmit: (value: AchievementFormValue, mode: AchievementEntryMode) => void
  /** Slot pemilih santri; tanpa slot berarti santri sudah ditentukan (drawer santri). */
  studentSlot?: ReactNode
  /** Slot pemilih banyak santri; bila diisi, form menampilkan pilihan Individu/Kelompok. */
  groupSlot?: ReactNode
  /** Jumlah santri pada mode kelompok, untuk ringkasan di bawah pemilih. */
  groupCount?: number
  /** Validasi pilihan santri sebelum unggah berkas dan simpan. */
  validateSelection?: (mode: AchievementEntryMode) => string | null
  /** Nilai awal untuk mode edit. Tanpa ini modal selalu kosong (tambah). */
  initial?: AchievementFormValue | null
}

interface FormValues {
  title: string
  category: string
  achievement_type?: string
  level?: string
  rank?: string
  organizer?: string
  achieved_at: Dayjs
  note?: string
}

const RANK_OPTIONS = [
  'Juara 1',
  'Juara 2',
  'Juara 3',
  'Juara Harapan 1',
  'Juara Harapan 2',
  'Juara Harapan 3',
  'Finalis',
].map((value) => ({ value }))

/** Form prestasi bersama untuk drawer santri dan rekap prestasi. */
export function AchievementModal({
  saving,
  onClose,
  onSubmit,
  studentSlot,
  groupSlot,
  groupCount = 0,
  validateSelection,
  initial,
}: AchievementModalProps) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const [form] = Form.useForm<FormValues>()
  const [uploading, setUploading] = useState(false)
  const [attachmentUrl, setAttachmentUrl] = useState(initial?.attachment_url ?? '')
  const [fileList, setFileList] = useState<UploadFile[]>(() =>
    initial?.attachment_url
      ? [
          {
            uid: 'existing',
            name: attachmentName(initial.attachment_url),
            status: 'done',
            url: initial.attachment_url,
          },
        ]
      : [],
  )
  const [entryMode, setEntryMode] = useState<AchievementEntryMode>('single')
  // Prestasi lama adalah satu baris per santri; mode kelompok hanya untuk input baru.
  const effectiveMode: AchievementEntryMode = initial ? 'single' : entryMode

  const initialValues: Partial<FormValues> = {
    title: initial?.title ?? '',
    category: initial?.category ?? 'lomba',
    achievement_type: initial?.achievement_type ?? 'akademik',
    level: initial?.level ?? undefined,
    rank: initial?.rank ?? '',
    organizer: initial?.organizer ?? '',
    achieved_at: initial ? dayjs(initial.achieved_at) : dayjs(),
    note: initial?.note ?? '',
  }

  const beforeUpload = (file: RcFile) => {
    const invalid = validateAchievementFile(file)
    if (invalid) {
      message.error(invalid)
      return Upload.LIST_IGNORE
    }
    setFileList([
      { uid: `${Date.now()}`, name: file.name, status: 'done', originFileObj: file },
    ])
    return false
  }

  const removeFile = () => {
    setFileList([])
    setAttachmentUrl('')
  }

  // Lampiran tersimpan dibuka dari URL-nya; berkas yang baru dipilih dibuka
  // lewat object URL sementara karena antd hanya menyimpan thumbnail-nya.
  const previewAttachment = (file: UploadFile) => {
    const url = file.url ?? (file.originFileObj ? URL.createObjectURL(file.originFileObj) : null)
    if (!url) return
    window.open(url, '_blank', 'noopener,noreferrer')
    if (!file.url) setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  const submit = async () => {
    let values: FormValues
    try {
      values = await form.validateFields()
    } catch {
      return
    }

    // Validasi pilihan santri sebelum unggah: jangan buang bandwidth berkas
    // kalau penerima prestasi belum dipilih.
    const selectionError = validateSelection?.(effectiveMode)
    if (selectionError) {
      message.warning(selectionError)
      return
    }

    setUploading(true)
    try {
      const file = fileList[0]?.originFileObj
      const url = file ? await uploadAchievementFile(file) : attachmentUrl
      onSubmit(
        {
          title: values.title.trim(),
          category: values.category,
          achievement_type: values.achievement_type || null,
          level: values.level ?? null,
          rank: values.rank?.trim() || null,
          achieved_at: values.achieved_at.format('YYYY-MM-DD'),
          organizer: values.organizer?.trim() || null,
          attachment_url: url || null,
          note: values.note?.trim() || null,
        },
        effectiveMode,
      )
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal mengunggah lampiran')
    } finally {
      setUploading(false)
    }
  }

  return (
    <AppModal
      open
      title={initial ? 'Edit Prestasi' : 'Tambah Prestasi'}
      subtitle={
        effectiveMode === 'group'
          ? 'Satu prestasi dicatat untuk semua anggota kelompok'
          : 'Catat lomba, beasiswa, atau penghargaan santri'
      }
      icon={initial ? <EditOutlined /> : <PlusOutlined />}
      onCancel={onClose}
      onOk={() => void submit()}
      confirmLoading={saving || uploading}
      okButtonProps={{ disabled: uploading }}
      destroyOnHidden
      width={560}
    >
      <Form form={form} layout="vertical" initialValues={initialValues}>
        {groupSlot && !initial && (
          <Form.Item label="Penerima prestasi" style={{ marginBottom: 12 }}>
            <Segmented
              block
              value={entryMode}
              onChange={(value) => setEntryMode(value as AchievementEntryMode)}
              options={[
                { value: 'single', label: 'Individu', icon: <UserOutlined /> },
                { value: 'group', label: 'Kelompok', icon: <TeamOutlined /> },
              ]}
            />
          </Form.Item>
        )}

        {(studentSlot || groupSlot) && (
          <Form.Item label={effectiveMode === 'group' ? 'Anggota kelompok' : 'Santri'} required>
            {effectiveMode === 'group' ? groupSlot : studentSlot}
            {effectiveMode === 'group' && (
              <div style={{ fontSize: 12, color: token.colorTextSecondary, marginTop: 6 }}>
                {groupCount > 0
                  ? `Prestasi ini dicatat untuk ${groupCount} santri.`
                  : 'Pilih santri yang ikut beregu.'}
              </div>
            )}
          </Form.Item>
        )}

        <Form.Item
          name="title"
          label="Nama prestasi"
          rules={[{ required: true, message: 'Isi nama prestasi' }]}
        >
          <Input placeholder="Juara 1 Olimpiade Matematika" maxLength={120} />
        </Form.Item>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: screens.md === false ? '1fr' : '1fr 1fr',
            columnGap: 12,
          }}
        >
          <Form.Item name="category" label="Kategori">
            <Select
              options={Object.entries(ACHIEVEMENT_CATEGORY_META).map(([value, meta]) => ({
                value,
                label: meta.label,
              }))}
            />
          </Form.Item>
          <Form.Item name="achievement_type" label="Jenis">
            <Select allowClear placeholder="Pilih jenis" options={ACHIEVEMENT_TYPE_OPTIONS} />
          </Form.Item>
          <Form.Item name="level" label="Tingkat">
            <Select
              allowClear
              placeholder="Pilih tingkat"
              options={Object.entries(ACHIEVEMENT_LEVEL_LABEL).map(([value, label]) => ({
                value,
                label,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="rank"
            label="Peringkat"
            rules={[{ max: 40, message: 'Peringkat maksimal 40 karakter' }]}
          >
            <AutoComplete
              options={RANK_OPTIONS}
              filterOption={(input, option) =>
                String(option?.value ?? '').toLowerCase().includes(input.toLowerCase())
              }
              placeholder="mis. Juara 1"
              allowClear
            />
          </Form.Item>
          <Form.Item name="organizer" label="Penyelenggara">
            <Input placeholder="Nama lembaga atau panitia" maxLength={120} />
          </Form.Item>
          <Form.Item
            name="achieved_at"
            label="Tanggal"
            rules={[{ required: true, message: 'Pilih tanggal' }]}
          >
            <DatePicker format="DD MMM YYYY" style={{ width: '100%' }} allowClear={false} />
          </Form.Item>
        </div>

        <Form.Item label="Lampiran" style={{ marginBottom: 8 }}>
          <Upload
            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
            listType="picture"
            maxCount={1}
            fileList={fileList}
            beforeUpload={beforeUpload}
            onRemove={removeFile}
            onPreview={previewAttachment}
          >
            <Button icon={<UploadOutlined />}>Pilih file</Button>
          </Upload>
          <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 6 }}>
            Sertifikat atau foto. JPG, PNG, WebP, atau PDF, maksimal 5 MB.
          </div>
        </Form.Item>

        <Form.Item name="note" label="Catatan">
          <Input.TextArea rows={2} maxLength={300} placeholder="Opsional" />
        </Form.Item>
      </Form>
    </AppModal>
  )
}
