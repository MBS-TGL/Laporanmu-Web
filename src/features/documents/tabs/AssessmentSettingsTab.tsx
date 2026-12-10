import { useState } from 'react'
import { App, Button, Card, Radio, Typography } from 'antd'
import { SaveOutlined } from '@ant-design/icons'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { useProfile } from '../../../shared/hooks/useProfile'
import { useAppSetting, useUpdateAppSetting } from '../../../shared/hooks/useAppSettings'

type Mode = 'semester' | 'meeting'

const SETTING_KEY = 'cocurricular.mode'

/** Pengaturan cara guru mencatat nilai kokurikuler (semester atau per pertemuan). */
export function AssessmentSettingsTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { role } = useProfile()
  const canWrite = role === 'developer' || role === 'admin'

  const setting = useAppSetting<{ mode?: string }>(SETTING_KEY, { mode: 'semester' })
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

  return (
    <div>
      {actions}

      <Card title="Pengaturan Penilaian Kokurikuler">
        <Typography.Paragraph type="secondary" style={{ marginTop: 0, fontSize: 13 }}>
          Pilih cara guru mencatat nilai kokurikuler. Pengaturan ini berlaku untuk pengisian
          nilai berikutnya.
        </Typography.Paragraph>

        <Radio.Group
          value={value}
          onChange={(event) => setDraft(event.target.value as Mode)}
          disabled={!canWrite}
          style={{ display: 'grid', gap: 14 }}
        >
          <Radio value="semester">
            <div>
              <div style={{ fontWeight: 600 }}>Per Semester</div>
              <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
                Satu catatan ringkasan per siswa untuk setiap dimensi.
              </Typography.Text>
            </div>
          </Radio>
          <Radio value="meeting">
            <div>
              <div style={{ fontWeight: 600 }}>Per Pertemuan</div>
              <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
                Catatan per tanggal pertemuan, dirangkum menjadi nilai akhir di rapor.
              </Typography.Text>
            </div>
          </Radio>
        </Radio.Group>

        {!canWrite && (
          <Typography.Text type="secondary" style={{ display: 'block', marginTop: 16, fontSize: 12 }}>
            Hanya admin dan developer yang dapat mengubah pengaturan ini.
          </Typography.Text>
        )}
      </Card>
    </div>
  )
}
