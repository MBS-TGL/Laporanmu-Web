import { describe, expect, it } from 'vitest'
import { STUDENT_EXPORT_COLUMNS, STUDENT_EXPORT_PRESETS } from './exportColumns'
import type { Student } from './types'

const student = {
  name: 'A. MUAZZAM AL ROZI',
  registration_code: 'REG-8HQU',
  nisn: '0125481703',
  nis: '511',
  gender: 'L',
  status: 'active',
  classes: { name: '7A' },
  dorms: { name: 'Asrama 1' },
  total_points: 40,
  phone: '081234567890',
  guardian_name: 'Muhammad Afrizal',
} as unknown as Student

function cell(key: string): unknown {
  const column = STUDENT_EXPORT_COLUMNS.find((c) => c.key === key)
  if (!column) throw new Error(`kolom ${key} tidak ada`)
  return column.value(student)
}

describe('STUDENT_EXPORT_COLUMNS', () => {
  it('menulis gender sebagai label, bukan kode L/P', () => {
    expect(cell('gender')).toBe('Laki-laki')
  })

  it('menulis status sebagai label, bukan kode DB', () => {
    expect(cell('status')).toBe('Aktif')
  })

  it('mengosongkan gender yang belum diisi', () => {
    const kosong = STUDENT_EXPORT_COLUMNS.find((c) => c.key === 'gender')!
    expect(kosong.value({ ...student, gender: null } as Student)).toBe('')
  })

  it('mempertahankan nilai mentah untuk status yang tidak dikenal', () => {
    const status = STUDENT_EXPORT_COLUMNS.find((c) => c.key === 'status')!
    expect(status.value({ ...student, status: 'lainnya' } as unknown as Student)).toBe('lainnya')
  })
})

describe('STUDENT_EXPORT_PRESETS', () => {
  it('semua kunci preset ada di daftar kolom', () => {
    const keys = new Set(STUDENT_EXPORT_COLUMNS.map((c) => c.key))
    for (const preset of STUDENT_EXPORT_PRESETS) {
      for (const key of preset.columnKeys) expect(keys.has(key)).toBe(true)
    }
  })
})
