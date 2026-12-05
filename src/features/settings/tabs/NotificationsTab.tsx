import { useState } from 'react'
import { Alert, App, Button, Card, Col, Divider, Form, Input, Row, Skeleton, Space, Tag, Typography } from 'antd'
import { BellOutlined, WhatsAppOutlined } from '@ant-design/icons'
import { Link } from 'react-router-dom'
import { AutoWaRow } from '../../../shared/components/AutoWaRow'
import { useAppSettings, useUpdateAppSetting } from '../../../shared/hooks/useAppSettings'
import { useFlagMap } from '../../../shared/hooks/useFeatureFlags'
import { useUpdateWaSettings, useWaSettingsStatus } from '../../../shared/hooks/useWaSettings'
import { useRbac } from '../../../shared/rbac/useRbac'
import { usePushSubscriptions } from '../../admin/portal'

export function NotificationsTab() {
  const { message } = App.useApp()
  const { can } = useRbac()
  const canConfigure = can('admin:settings')
  const flags = useFlagMap()
  const statusQuery = useWaSettingsStatus()
  const updateMutation = useUpdateWaSettings()

  const [token, setToken] = useState('')
  const [senderName, setSenderName] = useState('')
  const [autoViolation, setAutoViolation] = useState(false)
  const [autoBk, setAutoBk] = useState(false)
  const [autoSavings, setAutoSavings] = useState(false)
  const [autoSpp, setAutoSpp] = useState(false)
  const [autoCbt, setAutoCbt] = useState(false)
  const [autoAbsenMapel, setAutoAbsenMapel] = useState(false)
  const [autoRohani, setAutoRohani] = useState(false)

  const [loaded, setLoaded] = useState(false)
  const status = statusQuery.data
  if (status && !loaded) {
    setLoaded(true)
    setSenderName(status.sender_name ?? '')
    setAutoViolation(status.auto_violation_wa)
    setAutoBk(status.auto_bk_wa)
    setAutoSavings(status.auto_savings_wa)
    setAutoSpp(status.auto_spp_wa)
    setAutoCbt(status.auto_cbt_wa)
    setAutoAbsenMapel(status.auto_absen_mapel_wa)
    setAutoRohani(status.auto_rohani_wa)
  }

  const configured = status?.configured ?? false

  const handleSave = () => {
    if (!token.trim() && !configured) {
      message.warning('Tempel token perangkat WhatsApp terlebih dahulu')
      return
    }
    updateMutation.mutate(
      {
        token,
        senderName,
        autoViolation,
        autoBk,
        autoSavings,
        autoSpp,
        autoCbt,
        autoAbsenMapel,
        autoRohani,
      },
      {
        onSuccess: () => {
          message.success('Pengaturan notifikasi tersimpan')
          setToken('')
        },
        onError: (error) =>
          message.error(
            error instanceof Error
              ? error.message
              : 'Gagal menyimpan pengaturan. Pastikan Anda developer atau admin.',
          ),
      },
    )
  }

  if (statusQuery.isPending) {
    return (
      <Card style={{ maxWidth: 820 }}>
        <Skeleton active paragraph={{ rows: 8 }} />
      </Card>
    )
  }

  if (statusQuery.isError) {
    return (
      <Alert
        type="error"
        showIcon
        message="Gagal memuat pengaturan WhatsApp"
        description={statusQuery.error instanceof Error ? statusQuery.error.message : 'Data tidak tersedia'}
        action={
          <Button size="small" onClick={() => void statusQuery.refetch()}>
            Coba lagi
          </Button>
        }
      />
    )
  }

  const waRows = [
    {
      key: 'violation',
      title: 'Saat pelanggaran dicatat',
      description: 'Wali menerima pesan segera setelah poin pelanggaran tersimpan.',
      checked: autoViolation,
      onChange: setAutoViolation,
      flag: undefined,
    },
    {
      key: 'bk',
      title: 'Saat surat resmi Bimbingan Konseling diterbitkan',
      description: 'Memuat nomor surat dan tautan verifikasi yang sama dengan kop surat.',
      checked: autoBk,
      onChange: setAutoBk,
      flag: 'module.counseling',
    },
    {
      key: 'savings',
      title: 'Saat mutasi tabungan',
      description: 'Setoran atau penarikan beserta saldo akhir setelah dicatat petugas kas.',
      checked: autoSavings,
      onChange: setAutoSavings,
      flag: 'module.savings',
    },
    {
      key: 'spp',
      title: 'Saat pembayaran tagihan dicatat',
      description: 'Konfirmasi pembayaran: komponen, nominal, dan sisa tagihan.',
      checked: autoSpp,
      onChange: setAutoSpp,
      flag: 'module.finance_spp',
    },
    {
      key: 'cbt',
      title: 'Saat nilai ujian difinalisasi',
      description: 'Nilai CBT dikirim ke wali setelah penilaian selesai.',
      checked: autoCbt,
      onChange: setAutoCbt,
      flag: 'module.cbt',
    },
    {
      key: 'attendance',
      title: 'Saat santri alpa jam pelajaran',
      description: 'Maksimal satu pesan per santri per hari.',
      checked: autoAbsenMapel,
      onChange: setAutoAbsenMapel,
      flag: 'module.subject_attendance',
    },
    {
      key: 'worship',
      title: 'Saat butir ibadah dikuasai',
      description: 'Kemahiran wudhu, sholat, hafalan hadis, dan doa.',
      checked: autoRohani,
      onChange: setAutoRohani,
      flag: 'module.spiritual',
    },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 820 }}>
      <Card
        title={
          <Space size={6}>
            <WhatsAppOutlined />
            <span>WhatsApp Otomatis</span>
          </Space>
        }
      >
        <Alert
          type={configured ? 'success' : 'warning'}
          showIcon
          message={configured ? 'Perangkat WhatsApp sudah terpasang' : 'Perangkat WhatsApp belum diatur'}
          description={
            configured
              ? 'Biarkan kolom token kosong untuk tetap memakai perangkat yang tersimpan.'
              : 'Isi token perangkat untuk mengaktifkan pengiriman pesan ke wali.'
          }
          style={{ marginBottom: 16 }}
        />

        <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: 0 }}>
          Identitas sekolah pada kop rapor, surat, dan kwitansi diatur di{' '}
          <Link to="/report-cards?tab=template">Desain Rapor</Link>.
        </Typography.Paragraph>

        <Row gutter={12}>
          <Col xs={24} md={12}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
              Token Perangkat
            </Typography.Text>
            <Input.Password
              placeholder={configured ? 'Kosongkan untuk memakai token tersimpan' : 'Tempel token perangkat'}
              value={token}
              onChange={(event) => setToken(event.target.value)}
              autoComplete="new-password"
              disabled={!canConfigure}
            />
          </Col>
          <Col xs={24} md={12}>
            <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
              Nama Pengirim <Tag style={{ borderRadius: 6, fontSize: 11 }}>opsional</Tag>
            </Typography.Text>
            <Input
              placeholder="contoh: Pengasuhan Laporanmu"
              value={senderName}
              onChange={(event) => setSenderName(event.target.value)}
              maxLength={40}
              disabled={!canConfigure}
            />
          </Col>
        </Row>

        <Typography.Paragraph type="secondary" style={{ fontSize: 12, margin: '8px 0 0' }}>
          Token disimpan di server dan tidak pernah dikirim balik ke browser. Perangkat WhatsApp
          harus tetap terhubung agar pesan terkirim.
        </Typography.Paragraph>

        <Divider titlePlacement="start">Pesan otomatis ke wali</Divider>

        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          {waRows.map((row) => {
            const moduleDisabled = row.flag ? flags?.[row.flag] === false : false
            return (
              <div key={row.key}>
                <AutoWaRow
                  title={row.title}
                  description={
                    moduleDisabled
                      ? `${row.description} Modul sedang nonaktif.`
                      : row.description
                  }
                  checked={row.checked}
                  disabled={!configured || !canConfigure || moduleDisabled}
                  onChange={row.onChange}
                />
                {moduleDisabled && (
                  <Tag color="default" style={{ marginTop: 6 }}>
                    Modul nonaktif
                  </Tag>
                )}
              </div>
            )
          })}
        </Space>

        <Divider />
        <Button
          type="primary"
          onClick={handleSave}
          loading={updateMutation.isPending}
          disabled={!canConfigure}
        >
          Simpan Pengaturan WhatsApp
        </Button>
        {!canConfigure && (
          <Typography.Paragraph type="secondary" style={{ fontSize: 12, margin: '8px 0 0' }}>
            Hanya developer dan admin yang dapat mengubah pengaturan ini.
          </Typography.Paragraph>
        )}
      </Card>

      <PushSettingsCard enabled={canConfigure} />
    </div>
  )
}

interface PushKeyValue {
  public?: string
}

function PushSettingsCard({ enabled }: { enabled: boolean }) {
  const { message } = App.useApp()
  const settings = useAppSettings()
  const updateSetting = useUpdateAppSetting()
  const subscriptions = usePushSubscriptions(enabled)

  if (settings.isPending) {
    return (
      <Card>
        <Skeleton active paragraph={{ rows: 3 }} />
      </Card>
    )
  }

  const row = settings.data?.find((setting) => setting.key === 'push.vapid_public')
  const currentKey = ((row?.value ?? {}) as PushKeyValue).public ?? ''
  const devices = subscriptions.data?.length ?? 0
  const students = new Set((subscriptions.data ?? []).map((item) => item.student_id)).size

  return (
    <Card
      title={
        <Space size={6}>
          <BellOutlined />
          <span>Notifikasi Web</span>
        </Space>
      }
    >
      <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
        Kunci publik dipakai perangkat santri untuk berlangganan notifikasi. Kunci privat
        disimpan di server dan tidak boleh ditempel di sini.
      </Typography.Paragraph>

      <Form
        key={currentKey}
        layout="vertical"
        initialValues={{ publicKey: currentKey }}
        onFinish={({ publicKey }: { publicKey: string }) => {
          updateSetting.mutate(
            { key: 'push.vapid_public', value: { public: publicKey.trim() } },
            {
              onSuccess: () => message.success('Kunci notifikasi tersimpan'),
              onError: (error) =>
                message.error(error instanceof Error ? error.message : 'Gagal menyimpan kunci'),
            },
          )
        }}
        disabled={!enabled || updateSetting.isPending}
      >
        <Form.Item name="publicKey" label="Kunci Publik Notifikasi">
          <Input placeholder="Tempel kunci publik dari pengembang" />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={updateSetting.isPending}>
          Simpan Kunci
        </Button>
      </Form>

      <Divider />
      <Row gutter={16}>
        <Col xs={12}>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Perangkat terdaftar
          </Typography.Text>
          <Typography.Title level={4} style={{ margin: 0 }}>
            {devices}
          </Typography.Title>
        </Col>
        <Col xs={12}>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Santri berlangganan
          </Typography.Text>
          <Typography.Title level={4} style={{ margin: 0 }}>
            {students}
          </Typography.Title>
        </Col>
      </Row>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 0 }}>
        Kirim notifikasi uji dari <Link to="/admin?tab=portal">Administrasi, Akses Portal</Link>.
      </Typography.Paragraph>
    </Card>
  )
}
