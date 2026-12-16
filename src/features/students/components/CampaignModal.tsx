import { useState } from 'react'
import { App, DatePicker, Form, Input, InputNumber, Select, Typography } from 'antd'
import { LinkOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import {
  SCHOOL_LEVEL_OPTIONS,
  type SchoolLevel,
} from '../../../shared/utils/schoolLevel'
import { tracerQuestionsForLevel, type TracerCampaign } from '../tracerTypes'
import { tracerErrorMessage } from '../tracerApi'
import { useCreateTracerCampaign } from '../tracerHooks'

interface CampaignModalProps {
  open: boolean
  onClose: () => void
  defaultLevel?: SchoolLevel
}

interface FormValues {
  title: string
  graduation_year: number
  level: SchoolLevel
  expires_at: dayjs.Dayjs
}

/**
 * Buat kampanye tracer baru. Token mentah hanya ditampilkan sekali.
 *
 * Isi modal dimiliki `CampaignForm` yang menerima `key` dari jumlah kampanye
 * yang sudah dibuat — begitu satu kampanye selesai, form di-remount bersih
 * tanpa perlu `setState` di dalam effect.
 */
export function CampaignModal({ open, onClose, defaultLevel }: CampaignModalProps) {
  const [createdCount, setCreatedCount] = useState(0)
  return (
    <CampaignForm
      key={createdCount}
      open={open}
      onClose={onClose}
      defaultLevel={defaultLevel}
      onCreated={() => setCreatedCount((n) => n + 1)}
    />
  )
}

type CampaignFormProps = CampaignModalProps & { onCreated: () => void }

function CampaignForm({ open, onClose, defaultLevel, onCreated }: CampaignFormProps) {
  const { message } = App.useApp()
  const [form] = Form.useForm<FormValues>()
  const create = useCreateTracerCampaign()
  const [created, setCreated] = useState<{ campaign: TracerCampaign; token: string } | null>(null)
  const level = Form.useWatch('level', form) ?? defaultLevel ?? 'SMA'
  const questions = tracerQuestionsForLevel(level)

  const close = () => {
    if (created) onCreated()
    onClose()
  }

  const submit = async () => {
    const values = await form.validateFields()
    try {
      const result = await create.mutateAsync({
        title: values.title.trim(),
        graduation_year: values.graduation_year,
        level: values.level,
        questions,
        expires_at: values.expires_at.endOf('day').toISOString(),
      })
      setCreated(result)
    } catch (err) {
      message.error(tracerErrorMessage(err))
    }
  }

  const link = created ? `${window.location.origin}/tracer/${created.token}` : ''

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link)
      message.success('Tautan disalin')
    } catch {
      message.error('Gagal menyalin tautan')
    }
  }

  return (
    <AppModal
      open={open}
      onCancel={close}
      onOk={created ? close : submit}
      okText={created ? 'Selesai' : 'Buat Kampanye'}
      cancelText="Batal"
      cancelButtonProps={{ style: created ? { display: 'none' } : undefined }}
      confirmLoading={create.isPending}
      title={created ? 'Kampanye siap' : 'Kampanye Tracer Baru'}
      subtitle={
        created
          ? `Bagikan tautan ini ke alumni ${created.campaign.level ?? 'semua jenjang'} angkatan ${created.campaign.graduation_year}.`
          : 'Alumni mengisi lewat tautan publik dengan kode registrasi mereka.'
      }
      icon={<LinkOutlined />}
      destroyOnHidden
    >
      {created ? (
        <div style={{ display: 'grid', gap: 14 }}>
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
              Tautan angket
            </Typography.Text>
            <Input
              readOnly
              value={link}
              addonAfter={<Typography.Link onClick={() => void copyLink()}>Salin</Typography.Link>}
              style={{ marginTop: 4 }}
            />
          </div>
          <Typography.Text type="warning" style={{ fontSize: 12.5 }}>
            Token ini hanya ditampilkan sekali. Simpan tautannya sekarang, kami tidak menyimpan
            bentuk mentahnya.
          </Typography.Text>
        </div>
      ) : (
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            title: 'Tracer Alumni',
            graduation_year: dayjs().year(),
            level: defaultLevel ?? 'SMA',
            expires_at: dayjs().add(3, 'month'),
          }}
        >
          <Form.Item
            name="title"
            label="Nama kampanye"
            rules={[{ required: true, message: 'Nama kampanye wajib diisi' }]}
          >
            <Input placeholder="Tracer Alumni 2026" maxLength={80} />
          </Form.Item>
          <Form.Item
            name="level"
            label="Jenjang"
            rules={[{ required: true, message: 'Jenjang wajib dipilih' }]}
            extra="Kampanye hanya menerima alumni dari jenjang ini pada angkatan tersebut."
          >
            <Select options={SCHOOL_LEVEL_OPTIONS} placeholder="Pilih jenjang" />
          </Form.Item>
          <Form.Item
            name="graduation_year"
            label="Angkatan lulus"
            rules={[{ required: true, message: 'Angkatan wajib diisi' }]}
            extra="Hanya alumni dengan tahun lulus ini yang bisa mengisi."
          >
            <InputNumber
              min={1990}
              max={dayjs().year() + 1}
              style={{ width: '100%' }}
              placeholder="2026"
            />
          </Form.Item>
          <Form.Item
            name="expires_at"
            label="Berlaku sampai"
            rules={[{ required: true, message: 'Tanggal berakhir wajib diisi' }]}
            extra="Setelah tanggal ini tautan berhenti menerima jawaban."
          >
            <DatePicker style={{ width: '100%' }} format="DD MMM YYYY" />
          </Form.Item>
          <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
            Angket memakai {questions.length} pertanyaan baku untuk jenjang {level}: kegiatan
            sekarang, sekolah/kampus/tempat kerja, program, kota, WhatsApp, dan pesan.
          </Typography.Text>
        </Form>
      )}
    </AppModal>
  )
}
