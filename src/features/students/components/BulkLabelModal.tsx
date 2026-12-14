import { useState } from 'react'
import { Segmented, Select, Typography } from 'antd'
import { TagsOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { ModalFooter } from '../../../shared/components/ModalFooter'
import type { Student } from '../types'
import type { TagMode } from '../tags'

interface BulkLabelModalProps {
  open: boolean
  onClose: () => void
  selected: Student[]
  tagOptions: { value: string; label: string }[]
  saving: boolean
  onApply: (tags: string[], mode: TagMode) => void
}

/** Tambah atau hapus label untuk semua santri terpilih sekaligus. */
export function BulkLabelModal({
  open,
  onClose,
  selected,
  tagOptions,
  saving,
  onApply,
}: BulkLabelModalProps) {
  const [mode, setMode] = useState<TagMode>('add')
  const [tags, setTags] = useState<string[]>([])

  // Modal tetap ter-mount saat animasi tutup, jadi nilai awal diatur saat
  // dibuka (pola LabelPopover), bukan lewat effect penyetel state.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setMode('add')
      setTags([])
    }
  }

  const apply = () => {
    if (tags.length === 0) return
    onApply(tags, mode)
  }

  return (
    <AppModal
      open={open}
      onCancel={onClose}
      size="sm"
      icon={<TagsOutlined />}
      title="Label massal"
      subtitle={selected.length === 1 ? '1 santri terpilih' : `${selected.length} santri terpilih`}
      footer={
        <ModalFooter
          onCancel={onClose}
          onOk={apply}
          okText={mode === 'add' ? 'Tambahkan label' : 'Hapus label'}
          okDisabled={tags.length === 0}
          okTooltip="Pilih minimal satu label"
          okLoading={saving}
        />
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Segmented
          block
          options={[
            { label: 'Tambahkan', value: 'add' },
            { label: 'Hapus', value: 'remove' },
          ]}
          value={mode}
          onChange={(value) => setMode(value === 'remove' ? 'remove' : 'add')}
        />
        <Select
          mode="tags"
          value={tags}
          onChange={setTags}
          options={tagOptions}
          tokenSeparators={[',']}
          placeholder="Ketik label lalu Enter"
          aria-label="Label"
          style={{ width: '100%' }}
        />
        <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
          {mode === 'add'
            ? `Label akan ditambahkan ke ${selected.length} santri terpilih. Santri yang sudah punya label itu dilewati.`
            : `Label akan dihapus dari ${selected.length} santri terpilih. Santri yang tidak punya label itu dibiarkan.`}
        </Typography.Text>
      </div>
    </AppModal>
  )
}
