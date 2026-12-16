import { describe, expect, it } from 'vitest'
import { classLevelOf, studentSchoolLevel } from './schoolLevel'

describe('classLevelOf', () => {
  it('membaca grade angka', () => {
    expect(classLevelOf('7')).toBe('SMP')
    expect(classLevelOf('9')).toBe('SMP')
    expect(classLevelOf('10')).toBe('SMA')
    expect(classLevelOf('12')).toBe('SMA')
  })

  it('membaca grade romawi dan nama kelas', () => {
    expect(classLevelOf('X')).toBe('SMA')
    expect(classLevelOf(null, '10A')).toBe('SMA')
    expect(classLevelOf(null, '9C Reguler Putra')).toBe('SMP')
    expect(classLevelOf(null, 'SMA Muhammadiyah')).toBe('SMA')
    expect(classLevelOf(null, 'MTs Putra')).toBe('SMP')
  })

  it('tidak menebak saat informasi tidak cukup', () => {
    expect(classLevelOf(null, null)).toBeNull()
    expect(classLevelOf('', 'Reguler Putra')).toBeNull()
    expect(classLevelOf('6')).toBeNull()
    expect(classLevelOf('13')).toBeNull()
  })
})

describe('studentSchoolLevel', () => {
  it('mengutamakan kelas terakhir alumni', () => {
    expect(
      studentSchoolLevel({
        last_class: { name: '12 IPA 1', grade: '12' },
        classes: { name: '7A', grade: '7' },
      }),
    ).toBe('SMA')
  })

  it('jatuh ke kelas aktif bila kelas terakhir tidak ada', () => {
    expect(studentSchoolLevel({ classes: { name: '8B', grade: '8' } })).toBe('SMP')
  })
})
