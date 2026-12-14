import { describe, expect, it } from 'vitest'
import { groupGuardianFamilies, guardianIssues } from './guardianFamilies'
import type { GuardianFamilyRow } from './api'

const row = (over: Partial<GuardianFamilyRow> = {}): GuardianFamilyRow => ({
  id: 'g-1',
  name: 'Hartono',
  relation: 'father',
  phone: '081234567890',
  occupation: null,
  address: null,
  student: { id: 's-1', name: 'Ahmad Fauzan', registration_code: 'REG-1', class_name: '7A' },
  ...over,
})

describe('guardianIssues', () => {
  it('nama satu kata bukan masalah selama nomor HP ada', () => {
    expect(guardianIssues('081234567890')).toEqual([])
  })

  it('hanya nomor HP kosong yang dianggap perlu ditindaklanjuti', () => {
    expect(guardianIssues(null)).toEqual(['Nomor HP belum diisi'])
  })
})

describe('groupGuardianFamilies', () => {
  it('menggabungkan ayah dan ibu dengan nomor HP yang sama', () => {
    const groups = groupGuardianFamilies([
      row({ relation: 'father', phone: '0812-3456-7890' }),
      row({ id: 'g-2', relation: 'mother', phone: '081234567890' }),
    ])
    expect(groups).toHaveLength(1)
    expect(groups[0].relations).toEqual(['father', 'mother'])
    expect(groups[0].phone).toBe('0812-3456-7890')
    expect(groups[0].students).toHaveLength(1)
  })

  it('wali bernama satu kata tetap satu keluarga dan tidak ditandai cacat', () => {
    const groups = groupGuardianFamilies([row({ name: 'Hartono', phone: '081234567890' })])
    expect(groups[0].name).toBe('Hartono')
    expect(groups[0].issues).toEqual([])
  })

  it('wali tanpa nomor HP ditandai, bukan karena namanya', () => {
    const groups = groupGuardianFamilies([row({ name: 'Hartono', phone: null })])
    expect(groups[0].issues).toEqual(['Nomor HP belum diisi'])
  })

  it('nama kosong dilewati', () => {
    expect(groupGuardianFamilies([row({ name: '   ' })])).toHaveLength(0)
  })
})
