import { useState, type ReactNode } from 'react'
import { DatePicker, Input, Select, Space } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import {
  ACHIEVEMENT_CATEGORY_META,
  ACHIEVEMENT_LEVEL_LABEL,
  ACHIEVEMENT_TYPE_OPTIONS,
} from '../achievementMeta'

export interface AchievementFormValue {
  title: string
  category: string
  achievement_type: string | null
  level: string | null
  rank: string | null
  achieved_at: string
  organizer: string | null
  attachment_url: string | null
  note: string | null
}

interface AchievementModalProps {
  saving: boolean
  onClose: () => void
  onSubmit: (value: AchievementFormValue) => void
  /** Slot tambahan di atas form, mis. pemilih santri di halaman rekap. */
  studentSlot?: ReactNode
}

/** Form prestasi bersama untuk drawer santri dan rekap prestasi. */
export function AchievementModal({ saving, onClose, onSubmit, studentSlot }: AchievementModalProps) {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('lomba')
  const [achievementType, setAchievementType] = useState<string>('akademik')
  const [level, setLevel] = useState<string | undefined>()
  const [rank, setRank] = useState('')
  const [organizer, setOrganizer] = useState('')
  const [attachmentUrl, setAttachmentUrl] = useState('')
  const [achievedAt, setAchievedAt] = useState<Dayjs>(() => dayjs())

  return (
    <AppModal
      open
      title="Tambah Prestasi"
      icon={<PlusOutlined />}
      onCancel={onClose}
      onOk={() => {
        if (!title.trim()) return
        onSubmit({
          title: title.trim(),
          category,
          achievement_type: achievementType || null,
          level: level ?? null,
          rank: rank.trim() || null,
          achieved_at: achievedAt.format('YYYY-MM-DD'),
          organizer: organizer.trim() || null,
          attachment_url: attachmentUrl.trim() || null,
          note: null,
        })
      }}
      confirmLoading={saving}
      okButtonProps={{ disabled: !title.trim() }}
      destroyOnHidden
      width={560}
    >
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        {studentSlot}
        <Input
          placeholder="Nama prestasi, mis. Juara 1 Olimpiade Matematika"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
        />
        <Space size={8} wrap>
          <Select
            value={category}
            onChange={setCategory}
            style={{ width: 140 }}
            options={Object.entries(ACHIEVEMENT_CATEGORY_META).map(([value, meta]) => ({
              value,
              label: meta.label,
            }))}
          />
          <Select
            value={achievementType}
            onChange={setAchievementType}
            style={{ width: 150 }}
            options={ACHIEVEMENT_TYPE_OPTIONS}
          />
          <Select
            allowClear
            placeholder="Tingkat"
            value={level}
            onChange={setLevel}
            style={{ width: 160 }}
            options={Object.entries(ACHIEVEMENT_LEVEL_LABEL).map(([value, label]) => ({
              value,
              label,
            }))}
          />
          <Input
            placeholder="Peringkat"
            value={rank}
            onChange={(e) => setRank(e.target.value)}
            style={{ width: 120 }}
            maxLength={40}
          />
        </Space>
        <Space size={8} wrap>
          <Input
            placeholder="Penyelenggara"
            value={organizer}
            onChange={(e) => setOrganizer(e.target.value)}
            style={{ width: 220 }}
            maxLength={120}
          />
          <DatePicker
            value={achievedAt}
            onChange={(d) => d && setAchievedAt(d)}
            format="DD MMM YYYY"
            allowClear={false}
          />
        </Space>
        <Input
          placeholder="Tautan lampiran (sertifikat/foto), opsional"
          value={attachmentUrl}
          onChange={(e) => setAttachmentUrl(e.target.value)}
          maxLength={400}
        />
      </Space>
    </AppModal>
  )
}
