import { useState } from 'react'
import { Input, Typography } from 'antd'
import { StarOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { ModalFooter } from '../../../shared/components/ModalFooter'
import { ModalNotice } from '../../../shared/components/ModalNotice'
import { describeView, type ListView } from '../listView'
import type { SavedView } from '../savedViews'

interface SaveViewModalProps {
  open: boolean
  onClose: () => void
  /** Tampilan yang sedang aktif — ringkasannya ditampilkan sebelum diberi nama. */
  view: ListView
  savedViews: SavedView[]
  onSave: (name: string) => void
}

/** Beri nama filter yang sedang aktif agar bisa dipakai ulang dari menu "Tampilan tersimpan". */
export function SaveViewModal({ open, onClose, view, savedViews, onSave }: SaveViewModalProps) {
  const [name, setName] = useState('')

  const trimmed = name.trim()
  const duplicate = savedViews.some((v) => v.name.toLowerCase() === trimmed.toLowerCase())

  // Input dikosongkan di handler, bukan di effect — modal tetap ter-mount saat
  // animasi tutup berjalan, jadi state lokal adalah satu-satunya penyimpan nama.
  const close = () => {
    setName('')
    onClose()
  }
  const submit = () => {
    if (!trimmed || duplicate) return
    setName('')
    onSave(trimmed)
  }

  return (
    <AppModal
      open={open}
      onCancel={close}
      size="sm"
      icon={<StarOutlined />}
      title="Simpan tampilan"
      subtitle="Simpan kombinasi pencarian dan filter ini agar bisa dibuka lagi kapan saja"
      footer={
        <ModalFooter
          onCancel={close}
          onOk={submit}
          okText="Simpan tampilan"
          okDisabled={!trimmed || duplicate}
          okTooltip={duplicate ? 'Nama ini sudah dipakai' : ''}
        />
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Input
          autoFocus
          maxLength={40}
          showCount
          placeholder="Contoh: Belum lengkap data"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onPressEnter={submit}
          aria-label="Nama tampilan"
        />
        <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
          Isi: {describeView(view)}
        </Typography.Text>
        {duplicate && (
          <ModalNotice tone="warning" title="Nama sudah dipakai">
            Pilih nama lain atau hapus tampilan lama terlebih dahulu.
          </ModalNotice>
        )}
      </div>
    </AppModal>
  )
}
