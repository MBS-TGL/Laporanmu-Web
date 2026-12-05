import { App, Button, Card, Divider, Form, Input, Popconfirm, Skeleton, Typography } from 'antd'
import { LockOutlined, LogoutOutlined } from '@ant-design/icons'
import { useProfile } from '../../../shared/hooks/useProfile'
import { useChangePassword, useSignOutEverywhere } from '../hooks'

interface PasswordFormValues {
  current: string
  next: string
  confirm: string
}

export function SecurityTab() {
  const { profile, isLoading } = useProfile()
  const { message } = App.useApp()
  const [form] = Form.useForm<PasswordFormValues>()
  const changeMutation = useChangePassword()
  const signOutMutation = useSignOutEverywhere()

  if (isLoading) {
    return (
      <Card style={{ maxWidth: 640 }}>
        <Skeleton active paragraph={{ rows: 4 }} />
      </Card>
    )
  }

  const onSubmit = (values: PasswordFormValues) => {
    changeMutation.mutate(
      { current: values.current, next: values.next },
      {
        onSuccess: () => {
          message.success('Kata sandi diperbarui')
          form.resetFields()
        },
        onError: (error) =>
          message.error(error instanceof Error ? error.message : 'Gagal memperbarui kata sandi'),
      },
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 640 }}>
      <Card title="Ganti Kata Sandi">
        <Form<PasswordFormValues>
          form={form}
          layout="vertical"
          onFinish={onSubmit}
          disabled={changeMutation.isPending}
          requiredMark={false}
        >
          <Form.Item label="Email">
            <Input value={profile?.email ?? ''} disabled />
          </Form.Item>

          <Form.Item
            name="current"
            label="Kata Sandi Saat Ini"
            rules={[{ required: true, message: 'Kata sandi saat ini wajib diisi' }]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#94a3b8' }} />}
              autoComplete="current-password"
            />
          </Form.Item>

          <Form.Item
            name="next"
            label="Kata Sandi Baru"
            rules={[
              { required: true, message: 'Kata sandi baru wajib diisi' },
              { min: 8, message: 'Kata sandi minimal 8 karakter' },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#94a3b8' }} />}
              autoComplete="new-password"
            />
          </Form.Item>

          <Form.Item
            name="confirm"
            label="Ulangi Kata Sandi Baru"
            dependencies={['next']}
            rules={[
              { required: true, message: 'Ulangi kata sandi baru' },
              ({ getFieldValue }) => ({
                validator: (_rule, value) =>
                  !value || value === getFieldValue('next')
                    ? Promise.resolve()
                    : Promise.reject(new Error('Konfirmasi kata sandi tidak sama')),
              }),
            ]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#94a3b8' }} />}
              autoComplete="new-password"
            />
          </Form.Item>

          <Button type="primary" htmlType="submit" loading={changeMutation.isPending}>
            Simpan Kata Sandi
          </Button>
        </Form>
      </Card>

      <Card title="Sesi Perangkat">
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          Keluar dari semua perangkat yang masih memakai akun ini. Anda perlu masuk kembali
          setelahnya.
        </Typography.Paragraph>
        <Divider style={{ margin: '12px 0' }} />
        <Popconfirm
          title="Keluar dari semua sesi?"
          description="Semua perangkat akan terkeluar, termasuk perangkat ini."
          okText="Ya, Keluar Semua"
          cancelText="Batal"
          okButtonProps={{ danger: true, loading: signOutMutation.isPending }}
          onConfirm={() => signOutMutation.mutate()}
        >
          <Button danger icon={<LogoutOutlined />} loading={signOutMutation.isPending}>
            Keluar dari Semua Sesi
          </Button>
        </Popconfirm>
      </Card>
    </div>
  )
}
