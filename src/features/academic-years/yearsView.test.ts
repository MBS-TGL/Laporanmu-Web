import { describe, expect, it } from 'vitest'
import { selectYears } from './yearsView'
import type { AcademicYear, YearSort } from './types'

function year(overrides: Partial<AcademicYear>): AcademicYear {
  return {
    id: 'y',
    name: '2026/2027 Ganjil',
    semester: 'Odd',
    start_date: '2026-07-13',
    end_date: '2026-12-20',
    is_active: false,
    is_locked: false,
    curriculum: 'Merdeka',
    description: null,
    notes: null,
    deleted_at: null,
    ...overrides,
  }
}

const YEARS = [
  year({ id: 'a', name: '2026/2027 Ganjil', semester: 'Odd', start_date: '2026-07-13', is_active: true }),
  year({ id: 'b', name: '2026/2027 Genap', semester: 'Even', start_date: '2027-01-02', is_locked: true }),
  year({ id: 'c', name: '2025/2026 Genap', semester: 'Even', start_date: '2026-01-05', curriculum: 'K-13' }),
]

describe('selectYears', () => {
  it('mencari semester memakai label Ganjil/Genap', () => {
    const ganjil = selectYears(YEARS, {
      search: 'ganjil',
      onlyActive: false,
      onlyLocked: false,
    })
    expect(ganjil.map((item) => item.id)).toEqual(['a'])

    const genap = selectYears(YEARS, {
      search: 'genap',
      onlyActive: false,
      onlyLocked: false,
    })
    expect(genap.map((item) => item.id).sort()).toEqual(['b', 'c'])
  })

  it('menyaring kurikulum, aktif, dan terkunci', () => {
    expect(
      selectYears(YEARS, {
        search: '',
        curriculum: 'K-13',
        onlyActive: false,
        onlyLocked: false,
      }).map((item) => item.id),
    ).toEqual(['c'])
    expect(
      selectYears(YEARS, {
        search: '',
        onlyActive: true,
        onlyLocked: false,
      }).map((item) => item.id),
    ).toEqual(['a'])
    expect(
      selectYears(YEARS, {
        search: '',
        onlyActive: false,
        onlyLocked: true,
      }).map((item) => item.id),
    ).toEqual(['b'])
  })

  it('mengurutkan tanpa memutasi larik sumber', () => {
    const ids = (sortBy?: YearSort) =>
      selectYears(YEARS, { search: '', onlyActive: false, onlyLocked: false, sortBy }).map(
        (item) => item.id,
      )
    expect(ids()).toEqual(['b', 'a', 'c'])
    expect(ids('name_asc')).toEqual(['c', 'a', 'b'])
    expect(ids('start_asc')).toEqual(['c', 'a', 'b'])
    expect(YEARS.map((item) => item.id)).toEqual(['a', 'b', 'c'])
  })
})
