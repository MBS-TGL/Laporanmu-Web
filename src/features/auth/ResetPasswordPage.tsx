import { useEffect, useState } from 'react'
import { Alert, App, Button, Card, Form, Input, Result, Typography } from 'antd'
import { LockOutlined, MailOutlined } from '@ant-design/icons'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AuthLayout, FONT_FAMILY } from '../../shared/components/AuthLayout'
import { supabase } from '../../lib/supabase'
import { requestPasswordReset, updatePassword } from './api'

type Mode = 'loading' | 'request' | 'update' | 'done' | 'signed-in'

interface RequestValues {
  email: string
}

interface UpdateValues {
  password: string
  confirm: string
}

function readHashError(): string | null {
  if (typeof window === 'undefined') return null
  const raw = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash
  const params = new URLSearchParams(raw)
  const detail = params.get('error_description') ?? params.get('error')
  return detail ? decodeURIComponent(detail.replace(/\+/g, ' ')) : null
}

export function ResetPasswordPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const recoveryLink = searchParams.get('mode') === 'recovery'

  const [linkError, setLinkError] = useState<string | null>(() => readHashError())
  const [mode, setMode] = useState<Mode>(() =>
    linkError ? 'request' : recoveryLink ? 'update' : 'loading',
  )
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    document.title = 'Atur Ulang Kata Sandi · Laporanmu'
  }, [])

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setMode('update')
    })

    void supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        if (recoveryLink) {
          setLinkError('Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru.')
        }
        setMode((prev) => (prev === 'loading' || prev === 'update' ? 'request' : prev))
        return
      }

      setMode((prev) => (prev === 'loading' ? (recoveryLink ? 'update' : 'signed-in') : prev))
    })

    return () => subscription.unsubscribe()
  }, [recoveryLink])

  const onRequest = async (values: RequestValues) => {
    setLinkError(null)
    setSaving(true)
    try {
      await requestPasswordReset(values.email.trim())
      setSentTo(values.email.trim())
      message.success('Tautan pemulihan sudah dikirim')
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : 'Gagal mengirim tautan pemulihan',
      )
    } finally {
      setSaving(false)
    }
  }

  const onUpdate = async (values: UpdateValues) => {
    setSaving(true)
    try {
      await updatePassword(values.password)
      setMode('done')
      message.success('Kata sandi berhasil diperbarui')
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : 'Gagal memperbarui kata sandi',
      )
    } finally {
      setSaving(false)
    }
  }

  const cardStyle = {
    borderRadius: 12,
    border: '1px solid #e2e8f0',
    backgroundColor: '#ffffff',
  } as const

  return (
    <AuthLayout
      subtitle="Atur ulang kata sandi akun staf Laporanmu"
      footerLinks={[
        { to: '/login', label: 'Kembali ke Masuk' },
        { to: '/', label: 'Beranda' },
      ]}
    >
      <Card style={cardStyle} styles={{ body: { padding: '26px 24px' } }}>
        {mode === 'loading' && (
          <div style={{ textAlign: 'center', padding: '24px 0' }}>
            <Typography.Text type="secondary">Memeriksa tautan…</Typography.Text>
          </div>
        )}

        {mode === 'request' && (
          <>
            <Typography.Title level={4} style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
              Lupa Kata Sandi
            </Typography.Title>
            <Typography.Paragraph type="secondary" style={{ fontSize: 12.5, marginTop: 4 }}>
              Masukkan email akun. Kami akan mengirim tautan untuk membuat kata sandi baru.
            </Typography.Paragraph>

            {linkError && (
              <Alert
                type="warning"
                showIcon
                message="Tautan tidak valid"
                description={linkError}
                style={{ marginBottom: 16 }}
              />
            )}

            {sentTo ? (
              <>
                <Alert
                  type="success"
                  showIcon
                  message="Periksa email Anda"
                  description={`Tautan pemulihan sudah dikirim ke ${sentTo}. Tautan berlaku sesuai pengaturan Supabase.`}
                  style={{ marginBottom: 16 }}
                />
                <Button block onClick={() => setSentTo(null)}>
                  Kirim ke email lain
                </Button>
              </>
            ) : (
              <Form<RequestValues>
                layout="vertical"
                onFinish={(values) => void onRequest(values)}
                disabled={saving}
                requiredMark={false}
              >
                <Form.Item
                  name="email"
                  label="Email"
                  rules={[
                    { required: true, message: 'Email wajib diisi' },
                    { type: 'email', message: 'Format email tidak valid' },
                  ]}
                >
                  <Input
                    autoFocus
                    size="large"
                    prefix={<MailOutlined style={{ color: '#94a3b8' }} />}
                    placeholder="nama@laporan.mu"
                    autoComplete="email"
                  />
                </Form.Item>
                <Button type="primary" htmlType="submit" block size="large" loading={saving}>
                  Kirim Tautan Pemulihan
                </Button>
              </Form>
            )}
          </>
        )}

        {mode === 'update' && (
          <>
            <Typography.Title level={4} style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
              Buat Kata Sandi Baru
            </Typography.Title>
            <Typography.Paragraph type="secondary" style={{ fontSize: 12.5, marginTop: 4 }}>
              Gunakan minimal 8 karakter. Setelah tersimpan, masuk kembali dengan kata sandi baru.
            </Typography.Paragraph>

            <Form<UpdateValues>
              layout="vertical"
              onFinish={(values) => void onUpdate(values)}
              disabled={saving}
              requiredMark={false}
            >
              <Form.Item
                name="password"
                label="Kata Sandi Baru"
                rules={[
                  { required: true, message: 'Kata sandi baru wajib diisi' },
                  { min: 8, message: 'Kata sandi minimal 8 karakter' },
                ]}
              >
                <Input.Password
                  autoFocus
                  size="large"
                  prefix={<LockOutlined style={{ color: '#94a3b8' }} />}
                  autoComplete="new-password"
                />
              </Form.Item>
              <Form.Item
                name="confirm"
                label="Ulangi Kata Sandi Baru"
                dependencies={['password']}
                rules={[
                  { required: true, message: 'Ulangi kata sandi baru' },
                  ({ getFieldValue }) => ({
                    validator: (_rule, value) =>
                      !value || value === getFieldValue('password')
                        ? Promise.resolve()
                        : Promise.reject(new Error('Konfirmasi kata sandi tidak sama')),
                  }),
                ]}
              >
                <Input.Password
                  size="large"
                  prefix={<LockOutlined style={{ color: '#94a3b8' }} />}
                  autoComplete="new-password"
                />
              </Form.Item>
              <Button type="primary" htmlType="submit" block size="large" loading={saving}>
                Simpan Kata Sandi
              </Button>
            </Form>
          </>
        )}

        {mode === 'signed-in' && (
          <Result
            status="info"
            title="Anda sudah masuk"
            subTitle="Ganti kata sandi dari halaman Akun Saya, tab Keamanan."
            extra={
              <Button type="primary" onClick={() => navigate('/account?tab=security')}>
                Buka Akun Saya
              </Button>
            }
          />
        )}

        {mode === 'done' && (
          <Result
            status="success"
            title="Kata sandi diperbarui"
            subTitle="Masuk kembali dengan kata sandi baru Anda."
            extra={
              <Link to="/login">
                <Button type="primary">Masuk</Button>
              </Link>
            }
          />
        )}
      </Card>

      <Typography.Paragraph
        style={{
          textAlign: 'center',
          fontSize: 12,
          color: '#64748b',
          marginTop: 16,
          fontFamily: FONT_FAMILY,
        }}
      >
        Butuh bantuan? Hubungi administrator sekolah.
      </Typography.Paragraph>
    </AuthLayout>
  )
}
