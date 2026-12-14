import { CloseOutlined } from '@ant-design/icons'
import { theme } from 'antd'
import { motion } from 'motion/react'
import { microTransition, pageShellItemVariants } from '../motion'

export interface FilterChip {
  key: string
  label: string
  onClear: () => void
}

/**
 * Baris chip filter aktif yang bisa dihapus satu per satu — template dari StudentsPage.
 *
 * Chip dirender sebagai `<button>` bertinggi 44px, bukan `Tag closable`: silang
 * bawaan Tag hanya sekitar 14px dan itu satu-satunya cara melepas filter, jadi
 * di ponsel ia jadi target sentuh yang gagal minimum 44px (R-03).
 */
export function FilterChips({
  chips,
  marginTop,
  marginBottom,
  onClearAll,
}: {
  chips: FilterChip[]
  marginTop?: number
  marginBottom?: number
  /** Tampilkan tombol "Reset semua" bila ada lebih dari satu filter aktif. */
  onClearAll?: () => void
}) {
  const { token } = theme.useToken()
  if (chips.length === 0) return null
  return (
    <motion.div
      variants={pageShellItemVariants}
      initial="initial"
      animate="animate"
      transition={microTransition}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 6,
        marginBottom: marginBottom ?? 12,
        marginTop: marginTop ?? 12,
      }}
    >
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.onClear}
          aria-label={`Hapus filter ${chip.label}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            minHeight: 44,
            padding: '0 12px',
            borderRadius: 999,
            border: 'none',
            background: token.colorFillQuaternary,
            color: token.colorText,
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          <span>{chip.label}</span>
          <CloseOutlined aria-hidden="true" style={{ fontSize: 11, opacity: 0.65 }} />
        </button>
      ))}
      {onClearAll && (
        <button
          type="button"
          onClick={onClearAll}
          aria-label="Hapus semua filter"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            minHeight: 44,
            padding: '0 8px',
            border: 'none',
            background: 'transparent',
            color: token.colorPrimary,
            fontFamily: 'inherit',
            fontSize: 13,
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Reset semua
        </button>
      )}
    </motion.div>
  )
}

