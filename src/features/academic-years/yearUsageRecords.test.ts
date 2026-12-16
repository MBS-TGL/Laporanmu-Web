import { describe, expect, it } from 'vitest'
import {
  describeUsageRecord,
  describeUsageRecordDetails,
  emptyUsageLookups,
  formatUsageValue,
} from './yearUsageRecords'

describe('formatUsageValue', () => {
  it('memformat nominal, tanggal, boolean, jam, dan array', () => {
    expect(formatUsageValue('amount', 125000)).toBe('125.000')
    expect(formatUsageValue('start_date', '2026-07-13')).toBe('13 Jul 2026')
    expect(formatUsageValue('start_time', '07:00:00')).toBe('07:00')
    expect(formatUsageValue('is_break', true)).toBe('Non-KBM')
    expect(formatUsageValue('is_active', false)).toBe('Nonaktif')
    expect(formatUsageValue('is_primary', true)).toBe('Ya')
    expect(formatUsageValue('completed_juz', [30, 29])).toBe('30, 29')
    expect(formatUsageValue('snapshot', { a: 1 })).toBe('')
  })
})

describe('describeUsageRecord', () => {
  const lookups = emptyUseLookups()

  it('memakai relasi nama santri dan kelas', () => {
    const row = { student_id: 's1', class_id: 'c1', class_name: '8A' }
    const result = describeUsageRecord('student_monthly_reports', row, lookups, 'Evaluasi harian santri')
    expect(result.title).toBe('Ahmad Fauzan')
    expect(result.meta).toContain('Kelas: 8A')
  })

  it('memakai judul, meta, dan fallback label', () => {
    const shape = describeUsageRecord(
      'classes',
      { name: '7A', grade: '7', major: 'Tahfidz' },
      lookups,
      'Kelas',
    )
    expect(shape.title).toBe('7A')
    expect(shape.meta).toBe('Tingkat: 7 · Jurusan: Tahfidz')

    expect(describeUsageRecord('grade_configs', { bobot: { uh: 30 } }, lookups, 'Konfigurasi bobot nilai')).toEqual({
      title: 'Konfigurasi bobot nilai',
      meta: '',
    })
  })

  it('menyusun rincian tanpa kolom internal dan menerjemahkan nama kolom', () => {
    const details = describeUsageRecordDetails({
      id: 'x',
      entity_id: 'e',
      academic_year_id: 'y',
      created_at: '2026-01-01',
      student_id: 's1',
      amount: 50000,
      status: 'active',
      snapshot: { a: 1 },
    })
    expect(details).toEqual([
      { label: 'Nominal', value: '50.000' },
      { label: 'Status', value: 'active' },
    ])

    const withLookups = describeUsageRecordDetails(
      { student_id: 's1', name: 'Sholat Dhuha', start_time: '07:00:00', sort_order: 1, is_break: true },
      lookups,
    )
    expect(withLookups).toEqual([
      { label: 'Santri', value: 'Ahmad Fauzan' },
      { label: 'Nama', value: 'Sholat Dhuha' },
      { label: 'Jam mulai', value: '07:00' },
      { label: 'Urutan', value: '1' },
      { label: 'Jenis jam', value: 'Non-KBM' },
    ])
  })
})

function emptyUseLookups() {
  const base = emptyUsageLookups()
  return {
    ...base,
    students: { s1: 'Ahmad Fauzan' },
    classes: { c1: '8A' },
  }
}
