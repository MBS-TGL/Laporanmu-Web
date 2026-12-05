import { useState } from 'react'
import { Select, theme } from 'antd'
import { AppModal } from '../../../shared/components/AppModal'

interface BulkRoleModalProps {
  open: boolean
  roles: { value: string; label: string }[]
  disabled?: boolean
  saving?: boolean
  onCancel: () => void
  onApply: (role: string) => void
}

/**
 * Pilih satu role untuk diterapkan ke semua akun terpilih.
 *
 * Diekstrak dari `UsersTab` supaya pilihan role bisa diuji langsung: bug lama
 * memakai `onChange={(e) => setBulkRole(e.target.value)}`, padahal `Select`
 * memberi nilai (bukan event), sehingga pilihan tidak pernah tersimpan dan
 * tombol Terapkan selamanya nonaktif.
 *
 * `onChange` sengaja menerima nilai mentah, dan role `developer` tetap
 * dinonaktifkan di daftar karena hanya bisa diberikan per akun.
 */
export function BulkRoleModal({ open, roles, disabled, saving, onCancel, onApply }: BulkRoleModalProps) {
  const { token } = theme.useToken()
  const [role, setRole] = useState<string>()
  // Setiap kali dialog dibuka, pilihan dikosongkan. Diselesaikan saat render
  // (pola "adjust state when props change") karena setState di dalam effect
  // memicu render berantai dan ditolak lint repo ini.
  const [prevOpen, setPrevOpen] = useState(open)
  if (open !== prevOpen) {
    setPrevOpen(open)
    setRole(undefined)
  }

  return (
    <AppModal
      open={open}
      onCancel={onCancel}
      title="Ganti role akun"
      okText="Terapkan"
      confirmLoading={saving}
      okButtonProps={{ disabled: !role || role === 'developer' || disabled }}
      onOk={() => {
        if (role) onApply(role)
      }}
    >
      <Select
        placeholder="Pilih role baru"
        style={{ width: '100%' }}
        disabled={disabled}
        value={role}
        onChange={(value: string) => setRole(value)}
        aria-label="Role baru untuk akun terpilih"
        options={roles.map((r) => ({
          value: r.value,
          label: r.label,
          disabled: r.value === 'developer',
        }))}
      />
      <p style={{ margin: '12px 0', fontSize: 12.5, color: token.colorTextSecondary }}>
        Akun developer dan akun Anda sendiri tidak dapat diubah role-nya.
      </p>
    </AppModal>
  )
}
