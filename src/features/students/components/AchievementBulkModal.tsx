import { Alert, App, AutoComplete, DatePicker, Form, Grid, Input, Select } from 'antd'
import { EditOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import {
  ACHIEVEMENT_CATEGORY_META,
  ACHIEVEMENT_LEVEL_LABEL,
  ACHIEVEMENT_RANK_OPTIONS,
  ACHIEVEMENT_TYPE_OPTIONS,
} from '../achievementMeta'
import {
  buildAchievementBulkPatch,
  type AchievementBulkField,
  type AchievementBulkValues,
} from '../achievementBulk'
import type { Achievement, AchievementSharedPatch } from '../../extras/api'

interface AchievementBulkModalProps {
  /** Baris yang dipilih (mode grup sudah di-flatMap menjadi baris santri). */
  rows: Achievement[]
  saving: boolean
  onClose: () => void
  onSubmit: (patch: AchievementSharedPatch) => void
}

const FIELD_NAMES: AchievementBulkField[] = [
  'title',
  'category',
  'achievement_type',
  'level',
  'rank',
  'organizer',
  'achieved_at',
]

/**
 * Ubah massal field bersama. Nilai awal hanya diisi bila semua baris sepakat,
 * dan hanya field yang disentuh pengguna yang dikirim.
 */
export function AchievementBulkModal({
  rows,
  saving,
  onClose,
  onSubmit,
}: AchievementBulkModalProps) {
  const { message } = App.useApp()
  const screens = Grid.useBreakpoint()
  const [form] = Form.useForm<AchievementBulkValues>()

  const unanimous = <T,>(get: (row: Achievement) => T): T | undefined => {
    if (rows.length === 0) return undefined
    const first = get(rows[0])
    return rows.every((row) => get(row) === first) ? first : undefined
  }

  const sharedDate = unanimous((row) => row.achieved_at)
  const initialValues: AchievementBulkValues = {
    title: unanimous((row) => row.title),
    category: unanimous((row) => row.category),
    achievement_type: unanimous((row) => row.achievement_type) ?? undefined,
    level: unanimous((row) => row.level) ?? undefined,
    rank: unanimous((row) => row.rank) ?? undefined,
    organizer: unanimous((row) => row.organizer) ?? undefined,
    achieved_at: sharedDate ? dayjs(sharedDate) : undefined,
  }

  const submit = async () => {
    let values: AchievementBulkValues
    try {
      values = await form.validateFields()
    } catch {
      return
    }

    const touched: Partial<Record<AchievementBulkField, boolean>> = {}
    for (const name of FIELD_NAMES) touched[name] = form.isFieldTouched(name)

    const patch = buildAchievementBulkPatch(values, touched)
    if (Object.keys(patch).length === 0) {
      message.warning('Belum ada kolom yang diubah')
      return
    }
    onSubmit(patch)
  }

  return (
    <AppModal
      open
      title="Ubah Massal Prestasi"
      subtitle={`${rows.length} prestasi terpilih`}
      icon={<EditOutlined />}
      onCancel={onClose}
      onOk={() => void submit()}
      confirmLoading={saving}
      okText="Terapkan"
      cancelText="Batal"
      destroyOnHidden
      width={560}
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 14 }}
        title={`${rows.length} prestasi akan memakai nilai yang kamu ubah`}
        description="Kolom yang tidak disentuh dibiarkan apa adanya. Mengosongkan kolom opsional akan menghapus nilainya."
      />

      <Form form={form} layout="vertical" initialValues={initialValues}>
        <Form.Item name="title" label="Nama prestasi">
          <Input placeholder="Tidak diubah" maxLength={120} />
        </Form.Item>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: screens.md === false ? '1fr' : '1fr 1fr',
            columnGap: 12,
          }}
        >
          <Form.Item name="category" label="Kategori">
            <Select
              allowClear
              placeholder="Tidak diubah"
              options={Object.entries(ACHIEVEMENT_CATEGORY_META).map(([value, meta]) => ({
                value,
                label: meta.label,
              }))}
            />
          </Form.Item>
          <Form.Item name="achievement_type" label="Jenis">
            <Select allowClear placeholder="Tidak diubah" options={ACHIEVEMENT_TYPE_OPTIONS} />
          </Form.Item>
          <Form.Item name="level" label="Tingkat">
            <Select
              allowClear
              placeholder="Tidak diubah"
              options={Object.entries(ACHIEVEMENT_LEVEL_LABEL).map(([value, label]) => ({
                value,
                label,
              }))}
            />
          </Form.Item>
          <Form.Item name="rank" label="Peringkat">
            <AutoComplete
              allowClear
              options={ACHIEVEMENT_RANK_OPTIONS}
              filterOption={(input, option) =>
                String(option?.value ?? '').toLowerCase().includes(input.toLowerCase())
              }
              placeholder="Tidak diubah"
            />
          </Form.Item>
          <Form.Item name="organizer" label="Penyelenggara">
            <Input placeholder="Tidak diubah" maxLength={120} />
          </Form.Item>
          <Form.Item
            name="achieved_at"
            label="Tanggal"
            extra="Mengubah tanggal sekaligus menyesuaikan tahun ajaran lewat data tanggalnya."
          >
            <DatePicker format="DD MMM YYYY" style={{ width: '100%' }} placeholder="Tidak diubah" />
          </Form.Item>
        </div>
      </Form>
    </AppModal>
  )
}
