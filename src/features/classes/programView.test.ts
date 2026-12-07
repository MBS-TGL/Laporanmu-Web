import { describe, expect, it } from 'vitest'
import { selectPrograms } from './programView'
import type { ClassProgram } from './types'

function program(partial: Partial<ClassProgram> & { id: string; name: string }): ClassProgram {
  return {
    code: null,
    level: null,
    description: null,
    is_active: true,
    deleted_at: null,
    ...partial,
  }
}

const PROGRAMS: ClassProgram[] = [
  program({ id: 'p-1', name: 'International Class Program', code: 'ICP', level: '7-9' }),
  program({ id: 'p-2', name: 'Bilingual Class', code: 'BIL', level: '7', is_active: false }),
  program({ id: 'p-3', name: 'Tahfidz Intensif', code: 'THF', level: '8' }),
]

describe('selectPrograms', () => {
  it('mencari pada nama, kode, dan tingkat tanpa peduli huruf besar/kecil', () => {
    const byName = selectPrograms(PROGRAMS, { search: 'biling', status: undefined, sortBy: 'name_asc' })
    expect(byName.map((p) => p.id)).toEqual(['p-2'])

    const byCode = selectPrograms(PROGRAMS, { search: 'thf', status: undefined, sortBy: 'name_asc' })
    expect(byCode.map((p) => p.id)).toEqual(['p-3'])

    const byLevel = selectPrograms(PROGRAMS, { search: '7-9', status: undefined, sortBy: 'name_asc' })
    expect(byLevel.map((p) => p.id)).toEqual(['p-1'])
  })

  it('menyaring status aktif dan nonaktif', () => {
    expect(
      selectPrograms(PROGRAMS, { search: '', status: 'active', sortBy: 'name_asc' }).map((p) => p.id),
    ).toEqual(['p-1', 'p-3'])

    expect(
      selectPrograms(PROGRAMS, { search: '', status: 'inactive', sortBy: 'name_asc' }).map((p) => p.id),
    ).toEqual(['p-2'])
  })

  it('mengurutkan nama, tingkat, dan status dengan pengurutan nama sebagai penentu seri', () => {
    const byName = selectPrograms(PROGRAMS, { search: '', status: undefined, sortBy: 'name_desc' })
    expect(byName.map((p) => p.name)).toEqual([
      'Tahfidz Intensif',
      'International Class Program',
      'Bilingual Class',
    ])

    const byLevel = selectPrograms(PROGRAMS, { search: '', status: undefined, sortBy: 'level_desc' })
    expect(byLevel.map((p) => p.level)).toEqual(['8', '7-9', '7'])

    const byStatus = selectPrograms(PROGRAMS, { search: '', status: undefined, sortBy: 'status_desc' })
    expect(byStatus[0].is_active).toBe(false)
    expect(byStatus.at(-1)?.is_active).toBe(true)
  })

  it('tidak memutasi larik sumber', () => {
    const before = PROGRAMS.map((p) => p.id)
    selectPrograms(PROGRAMS, { search: '', status: undefined, sortBy: 'name_desc' })
    expect(PROGRAMS.map((p) => p.id)).toEqual(before)
  })
})
