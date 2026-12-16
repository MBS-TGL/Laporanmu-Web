import { describe, expect, it } from 'vitest'
import { buildReadinessItems, canLockYear, pickDefaultTargetYear } from './readiness'
import type { YearReadiness } from './types'

const ready: YearReadiness = {
  classesCount: 19,
  classSubjectsCount: 163,
  classesWithoutSubjects: 0,
  classesWithoutGrades: 0,
  finalReportClasses: 19,
  assignmentsCount: 29,
  slotsCount: 13,
  hasGradeConfig: true,
}

describe('buildReadinessItems', () => {
  it('semua lolos saat data lengkap', () => {
    const items = buildReadinessItems(ready)
    expect(items.every((item) => item.complete)).toBe(true)
    expect(items.map((item) => item.status)).toEqual(['Lengkap', 'Lengkap', 'Lengkap', 'Lengkap'])
    expect(canLockYear(ready)).toBe(true)
  })

  it('menandai kelas yang belum lengkap penilaian dan rapor tersisa', () => {
    const items = buildReadinessItems({
      ...ready,
      classesWithoutGrades: 2,
      finalReportClasses: 4,
    })
    expect(items[1]).toMatchObject({ complete: false, status: 'Belum selesai' })
    expect(items[1].detail).toBe('2 kelas belum lengkap penilaian')
    expect(items[2]).toMatchObject({ complete: false, status: '15 kelas tersisa' })
    expect(canLockYear({ ...ready, classesWithoutGrades: 2 })).toBe(false)
  })

  it('menandai rombel kosong dan penugasan kosong', () => {
    const items = buildReadinessItems({
      ...ready,
      classesCount: 0,
      classSubjectsCount: 0,
      finalReportClasses: 0,
      assignmentsCount: 0,
    })
    expect(items[0]).toMatchObject({ complete: false, status: 'Belum ada kelas' })
    expect(items[3]).toMatchObject({ complete: false, status: 'Belum ada' })
  })
})

describe('pickDefaultTargetYear', () => {
  const years = [
    { id: 'a', start_date: '2026-07-13' },
    { id: 'b', start_date: '2027-01-02' },
    { id: 'c', start_date: '2025-07-14' },
  ]

  it('memilih periode berikutnya berdasarkan tanggal mulai', () => {
    expect(pickDefaultTargetYear(years, 'a')?.id).toBe('b')
    expect(pickDefaultTargetYear(years, 'c')?.id).toBe('a')
    expect(pickDefaultTargetYear(years, 'b')).toBeUndefined()
  })
})
