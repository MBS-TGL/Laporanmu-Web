import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import { academicYearStart, isInAcademicYear } from './academicYear'

describe('academicYearStart', () => {
  it('memakai 1 Juli sebagai awal tahun ajaran', () => {
    expect(academicYearStart('2026/2027')?.format('YYYY-MM-DD')).toBe('2026-07-01')
    expect(academicYearStart('2025/2026')?.format('YYYY-MM-DD')).toBe('2025-07-01')
  })

  it('mengembalikan null untuk nama yang tidak berpola tahun', () => {
    expect(academicYearStart('Ganjil')).toBeNull()
    expect(academicYearStart('')).toBeNull()
    expect(academicYearStart('20/21')).toBeNull()
  })

  it('menolak tahun di luar rentang masuk akal', () => {
    expect(academicYearStart('1800/1801')).toBeNull()
    expect(academicYearStart('9999/10000')).toBeNull()
  })
})

describe('isInAcademicYear', () => {
  it('menerima tanggal di dalam rentang Juli sampai Juni', () => {
    expect(isInAcademicYear(dayjs('2026-07-01'), '2026/2027')).toBe(true)
    expect(isInAcademicYear(dayjs('2026-12-31'), '2026/2027')).toBe(true)
    expect(isInAcademicYear(dayjs('2027-06-30'), '2026/2027')).toBe(true)
  })

  it('menolak tanggal di luar rentang, termasuk 30 Juni sehari sebelum mulai', () => {
    expect(isInAcademicYear(dayjs('2026-06-30'), '2026/2027')).toBe(false)
    expect(isInAcademicYear(dayjs('2027-07-01'), '2026/2027')).toBe(false)
    expect(isInAcademicYear(dayjs('2026-01-15'), '2026/2027')).toBe(false)
  })

  it('mengembalikan false bila nama tahun tidak dikenali', () => {
    expect(isInAcademicYear(dayjs('2026-08-01'), 'Ganjil')).toBe(false)
  })
})
