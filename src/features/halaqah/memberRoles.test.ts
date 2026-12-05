import { describe, it, expect } from 'vitest'
import { formatRoleCounts, summarizeMembers } from './memberRoles'
import type { MemberRow } from './memberRoles'

const M = (role: MemberRow['role'], deleted: string | null = null): MemberRow => ({
  role,
  deleted_at: deleted,
})

describe('summarizeMembers', () => {
  it('menghitung total tanpa memasukkan baris terhapus', () => {
    const summary = summarizeMembers([
      M('student'),
      M('mudabbir'),
      M('student'),
      M('student', '2026-11-01T00:00:00Z'),
    ])
    expect(summary.total).toBe(3)
    expect(summary.byRole.student).toBe(2)
    expect(summary.byRole.mudabbir).toBe(1)
    expect(summary.byRole.munaqosyah).toBe(0)
  })

  it('role null dianggap anggota biasa (default 0074)', () => {
    expect(summarizeMembers([M(null)]).byRole.student).toBe(1)
  })

  it('tanpa data = angka nol, bukan error', () => {
    expect(summarizeMembers(undefined)).toEqual({ total: 0, byRole: { student: 0, mudabbir: 0, munaqosyah: 0 } })
    expect(summarizeMembers([])).toEqual({ total: 0, byRole: { student: 0, mudabbir: 0, munaqosyah: 0 } })
  })
})

describe('formatRoleCounts', () => {
  it('hanya menyebut peran yang jumlahnya > 0', () => {
    expect(
      formatRoleCounts(summarizeMembers([M('mudabbir'), M('mudabbir'), M('munaqosyah')])),
    ).toBe('2 Mudabbir · 1 Munaqosyah')
    expect(formatRoleCounts(summarizeMembers([M('mudabbir')]))).toBe('1 Mudabbir')
    expect(formatRoleCounts(summarizeMembers([M('student')]))).toBe('')
  })
})
