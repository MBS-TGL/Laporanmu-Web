import { useState, type ReactNode } from 'react'
import { App, Button, DatePicker, Form, Grid, Input, Select, Upload, theme } from 'antd'
import { EditOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons'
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

interface AchievementModalProps {
  saving: boolean
  onClose: () => void
  onSubmit: (value: AchievementFormValue) => void
  /** Slot pemilih santri; tanpa slot berarti santri sudah ditentukan (drawer santri). */
  studentSlot?: ReactNode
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

/** Form prestasi bersama untuk drawer santri dan rekap prestasi. */
export function AchievementModal({
  saving,
  onClose,
  onSubmit,
  studentSlot,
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

  const submit = async () => {
    let values: FormValues
    try {
      values = await form.validateFields()
    } catch {
      return
    }

    setUploading(true)
    try {
      const file = fileList[0]?.originFileObj
      const url = file ? await uploadAchievementFile(file) : attachmentUrl
      onSubmit({
        title: values.title.trim(),
        category: values.category,
        achievement_type: values.achievement_type || null,
        level: values.level ?? null,
        rank: values.rank?.trim() || null,
        achieved_at: values.achieved_at.format('YYYY-MM-DD'),
        organizer: values.organizer?.trim() || null,
        attachment_url: url || null,
        note: values.note?.trim() || null,
      })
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
      subtitle="Catat lomba, beasiswa, atau penghargaan santri"
      icon={initial ? <EditOutlined /> : <PlusOutlined />}
      onCancel={onClose}
      onOk={() => void submit()}
      confirmLoading={saving || uploading}
      okButtonProps={{ disabled: uploading }}
      destroyOnHidden
      width={560}
    >
      <Form form={form} layout="vertical" initialValues={initialValues}>
        {studentSlot && (
          <Form.Item label="Santri" required>
            {studentSlot}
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
          <Form.Item name="rank" label="Peringkat">
            <Input placeholder="mis. 1 atau Juara 2" maxLength={40} />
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
            maxCount={1}
            fileList={fileList}
            beforeUpload={beforeUpload}
            onRemove={removeFile}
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
