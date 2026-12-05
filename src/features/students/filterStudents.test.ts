import { describe, expect, it } from 'vitest'
import { matchesStudentFilters, matchesStudentList } from './filterStudents'
import type { Student } from './types'

function student(wafaLevel: Student['wafa_level']): Student {
  return { id: 's1', name: 'Budi', status: 'active', wafa_level: wafaLevel } as Student
}

describe('filter wafaMode', () => {
  it('mempertahankan santri yang belum ada tingkat Wafanya', () => {
    const rows = [student(null), student('wafa_2')].filter((s) =>
      matchesStudentList(s, { wafaMode: 'unexamined' }),
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].wafa_level).toBeNull()
  })

  it('tidak menyaring apa pun bila filter Wafa tidak dipakai', () => {
    const rows = [student(null), student('gharib')].filter((s) => matchesStudentList(s, {}))
    expect(rows).toHaveLength(2)
  })

  it('tetap mengecualikan alumni walaupun filter Wafa aktif', () => {
    const graduate = { ...student(null), status: 'graduated' } as Student
    expect(matchesStudentList(graduate, { wafaMode: 'unexamined' })).toBe(false)
  })
})

describe('filter asrama dan kelas', () => {
  const make = (id: string, extra: Partial<Student> = {}) =>
    ({ ...student(null), id, ...extra }) as Student

  it('menyaring berdasarkan asrama', () => {
    const rows = [make('s1', { dorm_id: 'd1' }), make('s2', { dorm_id: 'd2' })].filter((s) =>
      matchesStudentList(s, { dormId: 'd1' }),
    )
    expect(rows.map((s) => s.id)).toEqual(['s1'])
  })

  it('menyaring kelas dan asrama sekaligus', () => {
    const rows = [
      make('s1', { class_id: 'c1', dorm_id: 'd1' }),
      make('s2', { class_id: 'c1', dorm_id: 'd2' }),
      make('s3', { class_id: 'c2', dorm_id: 'd1' }),
    ].filter((s) => matchesStudentList(s, { classId: 'c1', dormId: 'd1' }))
    expect(rows.map((s) => s.id)).toEqual(['s1'])
  })

  it('tidak menyaring bila asrama tidak dipilih', () => {
    const rows = [make('s1', { dorm_id: 'd1' }), make('s2', { dorm_id: 'd2' })].filter((s) =>
      matchesStudentList(s, {}),
    )
    expect(rows).toHaveLength(2)
  })
})

describe('filter status', () => {
  it('membedakan santri aktif dan pindah', () => {
    const active = { ...student(null), status: 'active' } as Student
    const transferred = { ...student(null), status: 'transferred' } as Student
    expect(matchesStudentFilters(active, { status: 'active' })).toBe(true)
    expect(matchesStudentFilters(transferred, { status: 'active' })).toBe(false)
  })
})

describe('filter missing class / dorm', () => {
  const make = (extra: Partial<Student> = {}) => ({ ...student(null), ...extra }) as Student

  it('hanya mengembalikan santri tanpa kelas', () => {
    expect(matchesStudentFilters(make({ class_id: null }), { missing: 'class' })).toBe(true)
    expect(matchesStudentFilters(make({ class_id: 'c1' }), { missing: 'class' })).toBe(false)
  })

  it('hanya mengembalikan santri tanpa asrama', () => {
    expect(matchesStudentFilters(make({ dorm_id: null }), { missing: 'dorm' })).toBe(true)
    expect(matchesStudentFilters(make({ dorm_id: 'd1' }), { missing: 'dorm' })).toBe(false)
  })

  it('kelas dan asrama tidak saling memengaruhi', () => {
    const kelasKosong = make({ class_id: null, dorm_id: 'd1' })
    const asramaKosong = make({ class_id: 'c1', dorm_id: null })

    expect(matchesStudentFilters(kelasKosong, { missing: 'class' })).toBe(true)
    expect(matchesStudentFilters(kelasKosong, { missing: 'dorm' })).toBe(false)
    expect(matchesStudentFilters(asramaKosong, { missing: 'class' })).toBe(false)
    expect(matchesStudentFilters(asramaKosong, { missing: 'dorm' })).toBe(true)
  })

  it('tetap mengecualikan alumni dari daftar aktif', () => {
    const graduate = make({ class_id: null, status: 'graduated' })
    expect(matchesStudentList(graduate, { missing: 'class' })).toBe(false)
  })
})
