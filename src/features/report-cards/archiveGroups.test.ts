import { describe, expect, it } from 'vitest'
import { matchesYearFilter, resolveArchiveClassId, resolveArchiveYearId } from './archiveGroups'

const yearIdByName = new Map([
  ['2025/2026', 'ay-2526'],
  ['2026/2027', 'ay-2627'],
])
const studentClassMap = new Map<string, string | null>([
  ['s1', 'class-current'],
  ['s2', null],
])

describe('resolveArchiveClassId', () => {
  it('memakai snapshot kelas rapor, bukan kelas sekarang', () => {
    expect(resolveArchiveClassId({ student_id: 's1', class_id: 'class-vii' }, studentClassMap)).toBe('class-vii')
  })

  it('fallback ke kelas sekarang bila snapshot kosong', () => {
    expect(resolveArchiveClassId({ student_id: 's1', class_id: null }, studentClassMap)).toBe('class-current')
  })

  it('null bila tidak ada kelas sama sekali', () => {
    expect(resolveArchiveClassId({ student_id: 's2' }, studentClassMap)).toBeNull()
    expect(resolveArchiveClassId({ student_id: 'x' }, studentClassMap)).toBeNull()
  })
})

describe('resolveArchiveYearId', () => {
  it('memakai academic_year_id bila ada', () => {
    expect(resolveArchiveYearId({ student_id: 's1', academic_year_id: 'ay-2627' }, yearIdByName)).toBe('ay-2627')
  })

  it('menebak dari bulan: Juli masuk tahun ajaran baru', () => {
    expect(resolveArchiveYearId({ student_id: 's1', month: 7, year: 2026 }, yearIdByName)).toBe('ay-2627')
  })

  it('menebak dari bulan: Juni masih tahun ajaran lama', () => {
    expect(resolveArchiveYearId({ student_id: 's1', month: 6, year: 2027 }, yearIdByName)).toBe('ay-2627')
    expect(resolveArchiveYearId({ student_id: 's1', month: 6, year: 2026 }, yearIdByName)).toBe('ay-2526')
  })

  it('null bila tidak bisa ditentukan', () => {
    expect(resolveArchiveYearId({ student_id: 's1' }, yearIdByName)).toBeNull()
    expect(resolveArchiveYearId({ student_id: 's1', month: 12, year: 2030 }, yearIdByName)).toBeNull()
  })
})

describe('matchesYearFilter', () => {
  it('semua tahun lolos bila filter kosong', () => {
    expect(matchesYearFilter('ay-2627', undefined)).toBe(true)
    expect(matchesYearFilter(null, undefined)).toBe(true)
  })

  it('hanya tahun yang sama yang lolos', () => {
    expect(matchesYearFilter('ay-2627', 'ay-2627')).toBe(true)
    expect(matchesYearFilter('ay-2526', 'ay-2627')).toBe(false)
    expect(matchesYearFilter(null, 'ay-2627')).toBe(false)
  })
})
