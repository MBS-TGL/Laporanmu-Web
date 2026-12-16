import { describe, expect, it } from 'vitest'
import {
  academicPeriodLabel,
  previousAcademicPeriod,
  semesterLabel,
} from './academicPeriod'

describe('semesterLabel', () => {
  it('menerjemahkan nilai DB ke label Indonesia', () => {
    expect(semesterLabel('Odd')).toBe('Ganjil')
    expect(semesterLabel('Even')).toBe('Genap')
    expect(semesterLabel('ganjil')).toBe('Ganjil')
    expect(semesterLabel(null)).toBe('-')
  })
})

describe('previousAcademicPeriod', () => {
  const periods = [
    { id: 'y1', name: '2025/2026', semester: 'Odd', start_date: '2025-07-01' },
    { id: 'y2', name: '2025/2026', semester: 'Even', start_date: '2025-07-01' },
    { id: 'y3', name: '2026/2027', semester: 'Odd', start_date: '2026-07-01' },
  ]

  it('memilih periode kronologis tepat sebelumnya', () => {
    expect(previousAcademicPeriod(periods, 'y3')?.id).toBe('y2')
    expect(previousAcademicPeriod(periods, 'y2')?.id).toBe('y1')
    expect(previousAcademicPeriod(periods, 'y1')).toBeUndefined()
  })

  it('mengurutkan semester bila tanggal mulai sama', () => {
    expect(previousAcademicPeriod(periods, 'y3')?.semester).toBe('Even')
  })

  it('mengembalikan undefined tanpa id atau daftar kosong', () => {
    expect(previousAcademicPeriod(periods, undefined)).toBeUndefined()
    expect(previousAcademicPeriod([], 'y1')).toBeUndefined()
  })
})

describe('academicPeriodLabel', () => {
  it('menggabungkan nama dan semester', () => {
    expect(academicPeriodLabel({ id: 'y1', name: '2026/2027', semester: 'Odd' })).toBe(
      '2026/2027 Ganjil',
    )
    expect(academicPeriodLabel({ id: 'y1', name: '2026/2027' })).toBe('2026/2027')
  })

  it('tidak menggandakan semester yang sudah ada di nama', () => {
    expect(academicPeriodLabel({ id: 'y1', name: '2026/2027 Ganjil', semester: 'Odd' })).toBe(
      '2026/2027 Ganjil',
    )
  })
})
