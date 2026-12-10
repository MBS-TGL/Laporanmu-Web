import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { App, Button, Card, Radio, Typography, theme } from 'antd'
import {
  AppstoreOutlined,
  CalendarOutlined,
  DatabaseOutlined,
  SaveOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons'
import { StatChip } from '../../../shared/components/StatChip'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { useProfile } from '../../../shared/hooks/useProfile'
import {
  useAppSetting,
  useAppSettings,
  useUpdateAppSetting,
} from '../../../shared/hooks/useAppSettings'
import { useCocurricularStats } from '../hooks'

type Mode = 'semester' | 'meeting'

const SETTING_KEY = 'cocurricular.mode'

/** Pengaturan cara guru mencatat nilai kokurikuler, plus ringkasan data nyata. */
export function AssessmentSettingsTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { role } = useProfile()
  const canWrite = role === 'developer' || role === 'admin'
  const [searchParams, setSearchParams] = useSearchParams()

  const setting = useAppSetting<{ mode?: string }>(SETTING_KEY, { mode: 'semester' })
  const settingsQuery = useAppSettings()
  const modeRow = settingsQuery.data?.find((row) => row.key === SETTING_KEY)
  const statsQuery = useCocurricularStats()

  const savedMode: Mode = setting.mode === 'meeting' ? 'meeting' : 'semester'
  const [draft, setDraft] = useState<Mode | null>(null)
  const value = draft ?? savedMode
  const dirty = draft !== null && draft !== savedMode

  const update = useUpdateAppSetting()

  const handleSave = () => {
    update.mutate(
      { key: SETTING_KEY, value: { mode: value } },
      {
        onSuccess: () => {
          setDraft(null)
          message.success('Pengaturan penilaian disimpan')
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menyimpan pengaturan'),
      },
    )
  }

  const openScoring = () => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', 'cocurricular')
    setSearchParams(next, { preventScrollReset: true })
  }

  const actions = useTabActions(
    active,
    canWrite ? (
      <Button
        type="primary"
        icon={<SaveOutlined />}
        onClick={handleSave}
        disabled={!dirty}
        loading={update.isPending}
      >
        Simpan
      </Button>
    ) : null,
  )

  const optionStyle = (mode: Mode) => ({
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    width: '100%',
    marginInlineEnd: 0,
    padding: '14px 16px',
    border: `1px solid ${value === mode ? token.colorPrimary : token.colorBorderSecondary}`,
    borderRadius: 10,
    background: value === mode ? token.colorPrimaryBg : token.colorBgContainer,
  })

  const stats = statsQuery.data
  const updatedAt = modeRow?.updated_at
    ? new Date(modeRow.updated_at).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null

  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 880 }}>
      {actions}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <StatChip
          icon={<AppstoreOutlined />}
          label="Dimensi aktif"
          value={stats?.activeDims ?? 0}
          color="indigo"
          loading={statsQuery.isPending}
        />
        <StatChip
          icon={<UnorderedListOutlined />}
          label="Sub dimensi"
          value={stats?.subDims ?? 0}
          color="purple"
          loading={statsQuery.isPending}
        />
        <StatChip
          icon={<DatabaseOutlined />}
          label="Nilai semester"
          value={stats?.semesterScores ?? 0}
          color="emerald"
          loading={statsQuery.isPending}
        />
        <StatChip
          icon={<CalendarOutlined />}
          label="Catatan pertemuan"
          value={stats?.meetingScores ?? 0}
          color="amber"
          loading={statsQuery.isPending}
        />
      </div>

      <Card title="Pengaturan Penilaian Kokurikuler">
        <Typography.Paragraph type="secondary" style={{ marginTop: 0, fontSize: 13 }}>
          Berlaku untuk semua guru. Mengganti mode tidak menghapus data yang sudah ada.
        </Typography.Paragraph>

        <Radio.Group
          value={value}
          onChange={(event) => setDraft(event.target.value as Mode)}
          disabled={!canWrite}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 12,
          }}
        >
          <Radio value="semester" style={optionStyle('semester')}>
            <div>
              <div style={{ fontWeight: 600 }}>Per Semester</div>
              <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
                Satu catatan ringkasan per siswa untuk setiap dimensi.
              </Typography.Text>
            </div>
          </Radio>
          <Radio value="meeting" style={optionStyle('meeting')}>
            <div>
              <div style={{ fontWeight: 600 }}>Per Pertemuan</div>
              <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
                Catatan per tanggal pertemuan, terpisah dari ringkasan semester.
              </Typography.Text>
            </div>
          </Radio>
        </Radio.Group>

        {!canWrite && (
          <Typography.Text
            type="secondary"
            style={{ display: 'block', marginTop: 16, fontSize: 12 }}
          >
            Hanya admin dan developer yang dapat mengubah pengaturan ini.
          </Typography.Text>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginTop: 16,
          }}
        >
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {updatedAt ? `Terakhir diubah ${updatedAt}` : 'Belum pernah diubah'}
          </Typography.Text>
          <Button type="link" size="small" onClick={openScoring} style={{ paddingInline: 0 }}>
            Buka Nilai Kokurikuler
          </Button>
        </div>
      </Card>
    </div>
  )
}
