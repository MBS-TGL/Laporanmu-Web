import { useState } from 'react'
import { Alert, Button, Card, Empty, Form, Input, Select, Space, Tag, Typography, message } from 'antd'
import { LinkOutlined, LoginOutlined, SendOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { supabase } from '../../lib/supabase'
import { PublicShell } from './PublicShell'

interface Assignment {
  id: string
  title: string
  description: string | null
  published_at: string
  due_at: string | null
}

interface Identity {
  code: string
  pin: string
  name: string
  className?: string
}

interface IdentifyResult {
  error?: string
  student?: { id: string; name: string; class_name: string | null }
  assignments?: Assignment[]
}

interface SubmitResult {
  ok?: boolean
  error?: string
  student_name?: string
}

/**
 * Pengumpulan tugas tanpa akun: kode registrasi + PIN, jalur yang sama
 * dengan portal wali. Daftar tugas disaring per kelas santri; satu tugas
 * hanya punya satu baris per santri, kirim ulang menimpa tautan sebelumnya.
 */
export function SubmitPage() {
  const [identifyForm] = Form.useForm<{ code: string; pin: string }>()
  const [submitForm] = Form.useForm<{ material_id: string; file_url: string; note?: string }>()

  const [identity, setIdentity] = useState<Identity | null>(null)
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [identifying, setIdentifying] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<{ name: string; title: string } | null>(null)

  const identify = async () => {
    const values = await identifyForm.validateFields()
    setIdentifying(true)
    setError(null)
    setSuccess(null)

    const { data, error: rpcError } = await supabase.rpc('lms_student_assignments', {
      p_code: values.code,
      p_pin: values.pin,
    })

    setIdentifying(false)

    if (rpcError) {
      setError(rpcError.message)
      return
    }

    const result = (data ?? {}) as IdentifyResult
    if (result.error) {
      setError(result.error)
      return
    }

    setIdentity({
      code: values.code,
      pin: values.pin,
      name: result.student?.name ?? 'Santri',
      className: result.student?.class_name ?? undefined,
    })
    setAssignments(result.assignments ?? [])
  }

  const submit = async () => {
    if (!identity) return
    const values = await submitForm.validateFields()
    setSending(true)
    setError(null)
    setSuccess(null)

    const { data, error: rpcError } = await supabase.rpc('lms_submit_assignment', {
      p_code: identity.code,
      p_pin: identity.pin,
      p_material_id: values.material_id,
      p_file_url: values.file_url,
      p_note: values.note ?? null,
    })

    setSending(false)

    if (rpcError) {
      setError(rpcError.message)
      return
    }

    const result = (data ?? {}) as SubmitResult
    if (result.error) {
      setError(result.error)
      return
    }

    const title = assignments.find((item) => item.id === values.material_id)?.title ?? 'Tugas'
    setSuccess({ name: result.student_name ?? identity.name, title })
    message.success('Tugas terkirim')
    submitForm.setFieldsValue({ file_url: '', note: '' })
  }

  const reset = () => {
    setIdentity(null)
    setAssignments([])
    setSuccess(null)
    setError(null)
    identifyForm.resetFields()
    submitForm.resetFields()
  }

  return (
    <PublicShell tint="green" footerLabel="Pengumpulan tugas · Laporanmu">
      <div style={{ maxWidth: 560, margin: '0 auto', padding: '8px 0 32px' }}>
        <Typography.Title level={3} style={{ marginBottom: 4 }}>
          Kumpulkan Tugas
        </Typography.Title>
        <Typography.Paragraph type="secondary" style={{ marginBottom: 20 }}>
          Masukkan kode registrasi dan PIN yang dipakai di portal wali. Tugas yang muncul hanya
          untuk kelasmu. Tautan bisa berupa Google Drive, Docs, atau tautan lain yang bisa dibuka guru.
        </Typography.Paragraph>

        <Card styles={{ body: { padding: 20 } }}>
          {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
          {success && (
            <Alert
              type="success"
              showIcon
              style={{ marginBottom: 16 }}
              message={`Terima kasih, ${success.name}`}
              description={`Tugas "${success.title}" sudah tercatat.`}
            />
          )}

          {!identity ? (
            <Form form={identifyForm} layout="vertical" requiredMark={false} onFinish={() => void identify()}>
              <Form.Item
                name="code"
                label="Kode registrasi"
                rules={[{ required: true, message: 'Isi kode registrasi' }]}
              >
                <Input autoComplete="off" placeholder="Contoh: 2024001" />
              </Form.Item>

              <Form.Item name="pin" label="PIN" rules={[{ required: true, message: 'Isi PIN' }]}>
                <Input.Password autoComplete="off" placeholder="PIN portal wali" />
              </Form.Item>

              <Button
                type="primary"
                htmlType="submit"
                icon={<LoginOutlined />}
                loading={identifying}
                block
              >
                Lihat Tugas
              </Button>
            </Form>
          ) : (
            <Space direction="vertical" size={16} style={{ width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{identity.name}</div>
                  <div style={{ fontSize: 12.5, color: '#6b7280' }}>
                    {identity.className ?? 'Tanpa kelas'}
                  </div>
                </div>
                <Button size="small" onClick={reset}>
                  Ganti santri
                </Button>
              </div>

              {assignments.length === 0 ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Belum ada tugas untuk kelasmu"
                />
              ) : (
                <Form form={submitForm} layout="vertical" requiredMark={false} onFinish={() => void submit()}>
                  <Form.Item
                    name="material_id"
                    label="Tugas"
                    rules={[{ required: true, message: 'Pilih tugas' }]}
                  >
                    <Select
                      showSearch
                      optionFilterProp="label"
                      placeholder="Pilih tugas"
                      options={assignments.map((item) => ({
                        value: item.id,
                        label: item.due_at
                          ? `${item.title} · tenggat ${dayjs(item.due_at).format('DD/MM/YYYY')}`
                          : item.title,
                      }))}
                    />
                  </Form.Item>

                  <Form.Item
                    name="file_url"
                    label="Tautan tugas"
                    rules={[
                      { required: true, message: 'Isi tautan tugas' },
                      { type: 'url', message: 'Tautan harus diawali http:// atau https://' },
                    ]}
                  >
                    <Input prefix={<LinkOutlined />} placeholder="https://drive.google.com/…" />
                  </Form.Item>

                  <Form.Item name="note" label="Catatan (opsional)">
                    <Input.TextArea rows={3} maxLength={500} showCount />
                  </Form.Item>

                  <Space direction="vertical" style={{ width: '100%' }}>
                    <Button
                      type="primary"
                      htmlType="submit"
                      icon={<SendOutlined />}
                      loading={sending}
                      block
                    >
                      Kirim Tugas
                    </Button>
                    <Tag color="default">Kirim ulang akan mengganti tautan sebelumnya</Tag>
                  </Space>
                </Form>
              )}
            </Space>
          )}
        </Card>
      </div>
    </PublicShell>
  )
}
