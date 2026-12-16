import { describe, expect, it } from 'vitest'
import {
  filterAssignmentHistory,
  filterEmployeeGroups,
  groupAssignmentsByEmployee,
  historyYears,
} from './assignmentGroups'
import type { PositionAssignment } from './types'

function row(over: Partial<PositionAssignment>): PositionAssignment {
  return {
    id: over.id ?? 'a',
    position_id: over.position_id ?? 'p',
    employee_id: over.employee_id ?? 'e1',
    academic_year_id: over.academic_year_id ?? 'y1',
    entity_id: null,
    started_at: '2026-07-01',
    ended_at: null,
    is_primary: over.is_primary ?? false,
    decree_no: null,
    note: null,
    deleted_at: null,
    employees: over.employees ?? { id: 'e1', name: 'Ahmad', photo_url: null },
    staff_positions: over.staff_positions ?? { key: 'guru', label: 'Guru', group_key: 'support' },
    academic_years: over.academic_years ?? { id: 'y1', name: '2026/2027' },
    ...over,
  }
}

describe('groupAssignmentsByEmployee', () => {
  it('mengelompokkan per pegawai dan mengurutkan rangkap terbanyak dulu', () => {
    const groups = groupAssignmentsByEmployee([
      row({ id: 'a1', employee_id: 'e1', employees: { id: 'e1', name: 'Ahmad', photo_url: null } }),
      row({ id: 'a2', employee_id: 'e2', employees: { id: 'e2', name: 'Budi', photo_url: null } }),
      row({
        id: 'a3',
        employee_id: 'e1',
        is_primary: true,
        employees: { id: 'e1', name: 'Ahmad', photo_url: null },
      }),
    ])

    expect(groups).toHaveLength(2)
    expect(groups[0].employeeId).toBe('e1')
    expect(groups[0].count).toBe(2)
    // Pemegang utama tampil sebelum pendamping.
    expect(groups[0].assignments[0].id).toBe('a3')
    expect(groups[1].employeeId).toBe('e2')
  })

  it('menyaring berdasarkan nama pegawai atau jabatan', () => {
    const groups = groupAssignmentsByEmployee([
      row({ id: 'a1', employee_id: 'e1', employees: { id: 'e1', name: 'Ahmad', photo_url: null } }),
      row({
        id: 'a2',
        employee_id: 'e2',
        employees: { id: 'e2', name: 'Budi', photo_url: null },
        staff_positions: { key: 'waka', label: 'Waka Kurikulum', group_key: 'leadership' },
      }),
    ])

    expect(filterEmployeeGroups(groups, 'budi')).toHaveLength(1)
    expect(filterEmployeeGroups(groups, 'waka')).toHaveLength(1)
    expect(filterEmployeeGroups(groups, '')).toHaveLength(2)
    expect(filterEmployeeGroups(groups, 'zzz')).toHaveLength(0)
  })
})

describe('filterAssignmentHistory', () => {
  const rows = [
    row({
      id: 'a1',
      academic_year_id: 'y1',
      academic_years: { id: 'y1', name: '2025/2026' },
      employees: { id: 'e1', name: 'Ahmad', photo_url: null },
    }),
    row({
      id: 'a2',
      academic_year_id: 'y2',
      academic_years: { id: 'y2', name: '2026/2027' },
      employees: { id: 'e2', name: 'Budi', photo_url: null },
      decree_no: 'SK/014/2026',
    }),
  ]

  it('mengurutkan tahun ajaran terbaru lebih dulu', () => {
    expect(filterAssignmentHistory(rows, { search: '', yearId: '' }).map((r) => r.id)).toEqual([
      'a2',
      'a1',
    ])
  })

  it('menyaring tahun dan pencarian', () => {
    expect(
      filterAssignmentHistory(rows, { search: '', yearId: 'y1' }).map((r) => r.id),
    ).toEqual(['a1'])
    expect(
      filterAssignmentHistory(rows, { search: 'sk/014', yearId: '' }).map((r) => r.id),
    ).toEqual(['a2'])
  })

  it('mengumpulkan pilihan tahun unik urut terbaru', () => {
    expect(historyYears(rows)).toEqual([
      { id: 'y2', name: '2026/2027' },
      { id: 'y1', name: '2025/2026' },
    ])
  })
})
