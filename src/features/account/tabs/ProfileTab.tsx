import { useState } from 'react'
import { Alert, App, Avatar, Button, Card, Form, Input, Skeleton, Space, Typography, Upload } from 'antd'
import { UserOutlined, UploadOutlined } from '@ant-design/icons'
import { useProfile, type Profile } from '../../../shared/hooks/useProfile'
import { uploadMyAvatar } from '../api'
import { useUpdateMyProfile } from '../hooks'

interface ProfileFormValues {
  name: string
  phone?: string
}

export function ProfileTab() {
  const { profile, isLoading } = useProfile()

  if (isLoading) {
    return (
      <Card style={{ maxWidth: 640 }}>
        <Skeleton active paragraph={{ rows: 4 }} />
      </Card>
    )
  }

  if (!profile) {
    return (
      <Alert
        type="warning"
        showIcon
        message="Profil tidak ditemukan"
        description="Akun Anda tidak memiliki profil terdaftar. Hubungi administrator."
      />
    )
  }

  return <ProfileForm profile={profile} />
}

function ProfileForm({ profile }: { profile: Profile }) {
  const { message } = App.useApp()
  const updateMutation = useUpdateMyProfile()
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatar_url ?? null)
  const [uploading, setUploading] = useState(false)

  const handleFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      message.error('Pilih berkas gambar')
      return
    }
    setUploading(true)
    try {
      const url = await uploadMyAvatar(profile.id, file)
      setAvatarUrl(url)
      message.success('Foto siap disimpan')
    } catch (error) {
      const text = error instanceof Error ? error.message : 'Gagal mengunggah foto'
      message.error(
        text.includes('Bucket not found')
          ? 'Bucket avatar belum tersedia. Jalankan migrasi 0081 terlebih dahulu.'
          : text,
      )
    } finally {
      setUploading(false)
    }
  }

  const onFinish = (values: ProfileFormValues) => {
    updateMutation.mutate(
      {
        name: values.name.trim(),
        phone: values.phone?.trim() ? values.phone.trim() : null,
        avatarUrl,
      },
      {
        onSuccess: () => message.success('Profil tersimpan'),
        onError: (error) =>
          message.error(error instanceof Error ? error.message : 'Gagal menyimpan profil'),
      },
    )
  }

  return (
    <Card style={{ maxWidth: 640 }}>
      <Space size={16} align="center" style={{ marginBottom: 20 }} wrap>
        <Avatar
          shape="square"
          size={72}
          src={avatarUrl ?? undefined}
          icon={<UserOutlined />}
          style={{ background: '#eef2ff', color: '#4f46e5', borderRadius: 16 }}
        />
        <div>
          <Upload
            accept="image/*"
            showUploadList={false}
            disabled={uploading}
            beforeUpload={(file) => {
              void handleFile(file)
              return false
            }}
          >
            <Button icon={<UploadOutlined />} loading={uploading}>
              Ganti foto
            </Button>
          </Upload>
          <Typography.Paragraph type="secondary" style={{ fontSize: 12, margin: '6px 0 0' }}>
            Foto dikompres otomatis sebelum diunggah.
          </Typography.Paragraph>
        </div>
      </Space>

      <Form<ProfileFormValues>
        layout="vertical"
        initialValues={{ name: profile.name ?? '', phone: profile.phone ?? '' }}
        onFinish={onFinish}
        disabled={updateMutation.isPending}
        requiredMark={false}
      >
        <Form.Item
          name="name"
          label="Nama Lengkap"
          rules={[
            { required: true, message: 'Nama wajib diisi' },
            { min: 2, max: 80, message: 'Nama harus 2 sampai 80 karakter' },
          ]}
        >
          <Input placeholder="Nama lengkap" autoComplete="name" />
        </Form.Item>

        <Form.Item label="Email">
          <Input value={profile.email} disabled />
        </Form.Item>

        <Form.Item
          name="phone"
          label="Nomor WhatsApp / Telepon"
          rules={[
            {
              pattern: /^[0-9+ -]{8,20}$/,
              message: 'Gunakan 8 sampai 20 digit angka, spasi, atau tanda +',
            },
          ]}
        >
          <Input placeholder="08xxxxxxxxxx" inputMode="tel" autoComplete="tel" />
        </Form.Item>

        <Button type="primary" htmlType="submit" loading={updateMutation.isPending}>
          Simpan Profil
        </Button>
      </Form>
    </Card>
  )
}
