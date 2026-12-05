import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Link, useHref, useNavigate } from 'react-router-dom'
import { Alert, Button, Card, Checkbox, Form, Grid, Input, Typography } from 'antd'
import {
  ArrowRightOutlined,
  LockOutlined,
  MailOutlined,
  QrcodeOutlined,
  SearchOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import { useLogin } from './hooks'
import { AuthLayout, FONT_FAMILY } from '../../shared/components/AuthLayout'

const LOGIN_ERROR = 'Email atau kata sandi salah. Periksa kembali dan coba lagi.'

interface LoginFormValues {
  email: string
  password: string
  remember?: boolean
}

/** Tombol bergaya antd yang tetap berupa <a>, jadi bisa dibuka di tab baru. */
function QuickLink({ to, icon, children }: { to: string; icon: ReactNode; children: ReactNode }) {
  const navigate = useNavigate()
  const href = useHref(to)
  return (
    <Button
      size="small"
      className="clean-quick-btn"
      icon={icon}
      href={href}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        navigate(to)
      }}
      style={{
        fontWeight: 600,
        fontSize: 12,
        height: 32,
        borderRadius: 6,
        color: '#334155',
      }}
    >
      {children}
    </Button>
  )
}

export function LoginPage() {
  const login = useLogin()
  const [form] = Form.useForm<LoginFormValues>()
  const isMobile = Grid.useBreakpoint().md === false

  useEffect(() => {
    document.title = 'Masuk · Laporanmu'
  }, [])

  const onFinish = (values: LoginFormValues) => {
    login.mutate({
      email: values.email,
      password: values.password,
      remember: values.remember ?? true,
    })
  }

  return (
    <AuthLayout
      subtitle="Akses dashboard manajemen dan pelaporan santri"
      footerLinks={[{ to: '/', label: 'Kembali ke Beranda' }]}
    >
      <Card
        className="auth-card-shadow"
        style={{
          borderRadius: 12,
          border: '1px solid #e2e8f0',
          backgroundColor: '#ffffff',
        }}
        styles={{ body: { padding: isMobile ? '20px 18px' : '26px 24px' } }}
      >
        <div style={{ marginBottom: 18 }}>
          <Typography.Title
            level={4}
            style={{
              margin: 0,
              fontSize: 17,
              fontWeight: 700,
              letterSpacing: '-0.02em',
              color: '#0f172a',
              fontFamily: FONT_FAMILY,
            }}
          >
            Masuk
          </Typography.Title>
          <Typography.Text
            style={{
              fontSize: 12.5,
              color: '#64748b',
              display: 'block',
              marginTop: 2,
              fontFamily: FONT_FAMILY,
            }}
          >
            Gunakan akun staf terdaftar Anda
          </Typography.Text>
        </div>

        {login.error && (
          <Alert
            role="alert"
            type="error"
            showIcon={false}
            message={LOGIN_ERROR}
            style={{
              marginBottom: 16,
              borderRadius: 6,
              fontSize: 12.5,
              padding: '8px 12px',
            }}
          />
        )}

        <Form<LoginFormValues>
          form={form}
          layout="vertical"
          onFinish={onFinish}
          requiredMark={false}
          disabled={login.isPending}
        >
          <Form.Item
            name="email"
            label={
              <span style={{ fontSize: 12.5, fontWeight: 600, color: '#1e293b' }}>
                Email
              </span>
            }
            rules={[
              { required: true, message: 'Email wajib diisi' },
              { type: 'email', message: 'Format email tidak valid' },
            ]}
            style={{ marginBottom: 14 }}
          >
            <Input
              autoFocus
              className="clean-input"
              prefix={<MailOutlined style={{ color: '#94a3b8', marginRight: 6, fontSize: 13 }} />}
              placeholder="nama@laporan.mu"
              autoComplete="email"
              size="large"
              style={{
                height: 42,
                borderRadius: 7,
                fontSize: 13.5,
                fontFamily: FONT_FAMILY,
              }}
            />
          </Form.Item>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              marginBottom: 6,
            }}
          >
            {/* id input "password" dibuat otomatis oleh Form.Item name="password" */}
            <label htmlFor="password" style={{ fontSize: 12.5, fontWeight: 600, color: '#1e293b' }}>
              Kata Sandi
            </label>
            <Link
              to="/reset-password"
              style={{
                fontSize: 12,
                color: '#4f46e5',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              Lupa kata sandi?
            </Link>
          </div>

          <Form.Item
            name="password"
            rules={[{ required: true, message: 'Kata sandi wajib diisi' }]}
            style={{ marginBottom: 14 }}
          >
            <Input.Password
              className="clean-input"
              prefix={<LockOutlined style={{ color: '#94a3b8', marginRight: 6, fontSize: 13 }} />}
              placeholder="••••••••••••"
              autoComplete="current-password"
              size="large"
              iconRender={(visible) => (
                <button
                  type="button"
                  className="password-toggle"
                  aria-label={visible ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                >
                  {visible ? 'Sembunyikan' : 'Lihat'}
                </button>
              )}
              style={{
                height: 42,
                borderRadius: 7,
                fontSize: 13.5,
              }}
            />
          </Form.Item>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 16,
              fontSize: 12.5,
            }}
          >
            <Form.Item name="remember" valuePropName="checked" noStyle initialValue={true}>
              <Checkbox style={{ color: '#475569', fontSize: 12.5 }}>
                Ingat sesi perangkat ini
              </Checkbox>
            </Form.Item>
          </div>

          <Form.Item style={{ marginBottom: 14 }}>
            <Button
              type="primary"
              htmlType="submit"
              block
              size="large"
              loading={login.isPending}
              className="clean-primary-btn"
              style={{
                height: 42,
                borderRadius: 7,
                fontSize: 13.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <span>Masuk</span>
              <ArrowRightOutlined style={{ fontSize: 12 }} />
            </Button>
          </Form.Item>
        </Form>

        {/* Sub-Panel: Wali Santri (Akses Langsung Tanpa Akun) */}
        <div
          style={{
            marginTop: 6,
            padding: '12px 14px',
            borderRadius: 8,
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontWeight: 700,
              fontSize: 12.5,
              color: '#0f172a',
              marginBottom: 3,
            }}
          >
            <TeamOutlined style={{ color: '#4f46e5', fontSize: 13 }} />
            Wali Santri?
          </div>

          <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10, lineHeight: 1.45 }}>
            Cek rekam poin kedisiplinan dan rapor santri tanpa perlu akun.
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <QuickLink to="/check" icon={<SearchOutlined style={{ fontSize: 11 }} />}>
              Cek Poin
            </QuickLink>
            <QuickLink to="/verify" icon={<QrcodeOutlined style={{ fontSize: 11 }} />}>
              Verifikasi Rapor
            </QuickLink>
          </div>
        </div>
      </Card>
    </AuthLayout>
  )
}

export default LoginPage
