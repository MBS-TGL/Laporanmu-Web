import { useState } from 'react'
import { App, Alert, Button, Card, Segmented, Skeleton, Switch, Tag, theme } from 'antd'
import { SaveOutlined } from '@ant-design/icons'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useFlag } from '../../../shared/hooks/useFeatureFlags'
import { useEntityScope } from '../../entities/hooks'
import { useAttendanceSettings, useSaveAttendanceSettings } from './hooks'
import type { AttendanceSettings } from './types'

/** Tab pengaturan mode presensi: kamera/wajah, QR dinamis, dan mode verifikasi. */
export function SettingsDashboardTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const { entityId } = useEntityScope()
  const faceModuleEnabled = useFlag('module.face_recognition', false)
  const settingsQuery = useAttendanceSettings()
  const saveMutation = useSaveAttendanceSettings()

  const [draft, setDraft] = useState<Partial<AttendanceSettings>>({})

  if (settingsQuery.isPending) {
    return (
      <Card>
        <Skeleton active paragraph={{ rows: 4 }} />
      </Card>
    )
  }

  // Gagal memuat bukan "belum diatur": menulis "Belum pernah diatur" saat query
  // error adalah klaim tentang data yang tidak diketahui (UI-PATTERN §10).
  if (settingsQuery.isError) {
    return (
      <Alert
        type="error"
        showIcon
        style={{ borderRadius: 10 }}
        message="Gagal memuat pengaturan presensi"
        description="Status saklar di bawah belum diketahui. Periksa koneksi lalu coba lagi."
        action={
          <Button size="small" onClick={() => void settingsQuery.refetch()}>
            Coba lagi
          </Button>
        }
      />
    )
  }

  const settings = settingsQuery.data
  const value: AttendanceSettings = {
    entity_id: settings?.entity_id ?? '',
    face_enabled: draft.face_enabled ?? settings?.face_enabled ?? false,
    qr_enabled: draft.qr_enabled ?? settings?.qr_enabled ?? false,
    face_mode: (draft.face_mode ?? settings?.face_mode ?? 'fast') as 'fast' | 'secure',
    qr_ttl_seconds: draft.qr_ttl_seconds ?? settings?.qr_ttl_seconds ?? 30,
    updated_at: settings?.updated_at ?? '',
  }

  const patch = (p: Partial<AttendanceSettings>) => setDraft((prev) => ({ ...prev, ...p }))
  const dirty = Object.keys(draft).length > 0

  const rows = [
    {
      key: 'qr',
      label: 'QR Code Dinamis',
      description:
        'Presensi dengan memindai QR pada titik lokasi. Token berumur pendek dan berganti otomatis.',
      enabled: value.qr_enabled,
      disabled: false,
      onToggle: (checked: boolean) => patch({ qr_enabled: checked }),
      extra: null,
    },
    {
      key: 'face',
      label: 'Kamera / Wajah',
      description: faceModuleEnabled
        ? 'Presensi menggunakan kamera dan pengenalan wajah.'
        : 'Belum tersedia: mesin pengenalan wajah belum diaktifkan untuk sekolah ini.',
      enabled: value.face_enabled,
      disabled: !faceModuleEnabled,
      onToggle: (checked: boolean) => patch({ face_enabled: checked }),
      extra:
        value.face_enabled && faceModuleEnabled ? (
          <Segmented
            size="small"
            value={value.face_mode}
            onChange={(v) => patch({ face_mode: v as 'fast' | 'secure' })}
            options={[
              { value: 'fast', label: 'Cepat' },
              { value: 'secure', label: 'Ketat' },
            ]}
          />
        ) : null,
    },
  ]

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <Card style={{ borderColor: token.colorBorderSecondary }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'center',
            paddingBottom: 14,
            marginBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <span style={{ fontSize: 12.5, color: token.colorTextSecondary, flex: '1 1 240px' }}>
            Aktifkan metode presensi yang boleh dipakai. Perubahan baru berlaku setelah disimpan.
          </span>
          <span style={{ fontSize: 12, color: token.colorTextTertiary }}>
            {value.updated_at
              ? `Terakhir diperbarui ${new Date(value.updated_at).toLocaleString('id-ID')}`
              : 'Belum pernah diatur'}
          </span>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            disabled={!canWrite || !dirty}
            loading={saveMutation.isPending}
            onClick={() => {
              if (!entityId) {
                message.error('Lembaga aktif belum termuat')
                return
              }
              saveMutation.mutate(
                {
                  entityId,
                  values: {
                    face_enabled: value.face_enabled,
                    qr_enabled: value.qr_enabled,
                    face_mode: value.face_mode,
                    qr_ttl_seconds: value.qr_ttl_seconds,
                  },
                },
                {
                  onSuccess: () => {
                    message.success('Pengaturan presensi disimpan')
                    setDraft({})
                  },
                  onError: (err: Error) => message.error(err.message || 'Gagal menyimpan'),
                },
              )
            }}
          >
            Simpan Pengaturan
          </Button>
        </div>

        <div style={{ display: 'grid', gap: 0 }}>
          {rows.map((row, index) => (
            <div
              key={row.key}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
                padding: '12px 0',
                borderTop: index === 0 ? undefined : `1px solid ${token.colorBorderSecondary}`,
              }}
            >
              <div style={{ flex: '1 1 260px', minWidth: 200 }}>
                <div style={{ fontWeight: 600 }}>{row.label}</div>
                <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                  {row.description}
                </div>
              </div>
              {row.extra}
              <Switch
                checked={row.enabled}
                disabled={!canWrite || row.disabled}
                onChange={row.onToggle}
                checkedChildren="ON"
                unCheckedChildren="OFF"
                aria-label={`Aktifkan ${row.label}`}
              />
            </div>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            alignItems: 'center',
            paddingTop: 12,
            marginTop: 4,
            borderTop: `1px solid ${token.colorBorderSecondary}`,
          }}
        >
          <span style={{ fontSize: 12, color: token.colorTextTertiary }}>
            Masa berlaku token QR
          </span>
          <Tag style={{ marginInlineEnd: 0 }}>{value.qr_ttl_seconds} detik</Tag>
          <span style={{ fontSize: 12, color: token.colorTextTertiary }}>
            Nilai tetap dari konfigurasi server.
          </span>
        </div>
      </Card>
    </div>
  )
}
