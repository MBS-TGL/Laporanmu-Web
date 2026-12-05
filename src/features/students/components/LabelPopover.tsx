import { useState } from 'react'
import { App, Button, Popover, Select } from 'antd'
import { useQueryClient } from '@tanstack/react-query'
import { TagsOutlined } from '@ant-design/icons'
import { updateStudentTags } from '../api'
import type { Student } from '../types'

interface LabelPopoverProps {
  student: Student
  tags: string[]
  onSaved: (tags: string[]) => void
}

export function LabelPopover({ student, tags, onSaved }: LabelPopoverProps) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState<string[]>(tags)
  const [saving, setSaving] = useState(false)
  const { message } = App.useApp()
  const queryClient = useQueryClient()

  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setValue(tags)
  }

  const save = async () => {
    setSaving(true)
    try {
      await updateStudentTags(student.id, value)
      onSaved(value)
      queryClient.invalidateQueries({ queryKey: ['students', 'list'] })
      queryClient.invalidateQueries({ queryKey: ['students', 'detail', student.id] })
      queryClient.invalidateQueries({ queryKey: ['student-stats'] })
      message.success('Label berhasil disimpan')
      setOpen(false)
    } catch {
      message.error('Gagal menyimpan label')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger="click"
      placement="topLeft"
      content={
        <div style={{ width: 240 }}>
          <Select
            mode="tags"
            value={value}
            onChange={setValue}
            placeholder="Ketik tag lalu Enter"
            tokenSeparators={[',']}
            style={{ width: '100%' }}
            size="small"
          />
          <Button type="primary" size="small" block loading={saving} onClick={save} style={{ marginTop: 8 }}>
            Simpan Label
          </Button>
        </div>
      }
    >
      <Button icon={<TagsOutlined />}>Label</Button>
    </Popover>
  )
}
