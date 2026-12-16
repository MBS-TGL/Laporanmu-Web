import type { PositionAssignment } from './types'

export interface EmployeeAssignmentGroup {
  employeeId: string
  name: string
  assignments: PositionAssignment[]
  count: number
}

/**
 * Kelompokkan penugasan satu tahun ajaran per pegawai.
 * Urutan: rangkap terbanyak lebih dulu, lalu nama A-Z.
 */
export function groupAssignmentsByEmployee(
  assignments: readonly PositionAssignment[],
): EmployeeAssignmentGroup[] {
  const groups = new Map<string, EmployeeAssignmentGroup>()
  for (const row of assignments) {
    const key = row.employee_id
    const group = groups.get(key) ?? {
      employeeId: key,
      name: row.employees?.name?.trim() || 'Pegawai tanpa nama',
      assignments: [],
      count: 0,
    }
    group.assignments.push(row)
    group.count += 1
    groups.set(key, group)
  }
  for (const group of groups.values()) {
    group.assignments.sort((a, b) => {
      if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1
      return (a.staff_positions?.label ?? '').localeCompare(
        b.staff_positions?.label ?? '',
        'id',
      )
    })
  }
  return [...groups.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'id'),
  )
}

export function filterEmployeeGroups(
  groups: readonly EmployeeAssignmentGroup[],
  query: string,
): EmployeeAssignmentGroup[] {
  const q = query.trim().toLowerCase()
  if (!q) return [...groups]
  return groups.filter((group) => {
    if (group.name.toLowerCase().includes(q)) return true
    return group.assignments.some((row) =>
      `${row.staff_positions?.label ?? ''}`.toLowerCase().includes(q),
    )
  })
}

export interface HistoryFilter {
  search: string
  yearId: string
}

export function filterAssignmentHistory(
  rows: readonly PositionAssignment[],
  filter: HistoryFilter,
): PositionAssignment[] {
  const q = filter.search.trim().toLowerCase()
  return rows
    .filter((row) => {
      if (filter.yearId && row.academic_year_id !== filter.yearId) return false
      if (!q) return true
      return `${row.employees?.name ?? ''} ${row.staff_positions?.label ?? ''} ${
        row.decree_no ?? ''
      } ${row.academic_years?.name ?? ''}`
        .toLowerCase()
        .includes(q)
    })
    .sort((a, b) => {
      const yearA = a.academic_years?.name ?? ''
      const yearB = b.academic_years?.name ?? ''
      if (yearA !== yearB) return yearB.localeCompare(yearA, 'id', { numeric: true })
      const nameA = a.employees?.name ?? ''
      const nameB = b.employees?.name ?? ''
      if (nameA !== nameB) return nameA.localeCompare(nameB, 'id')
      return (a.staff_positions?.label ?? '').localeCompare(
        b.staff_positions?.label ?? '',
        'id',
      )
    })
}

export function historyYears(rows: readonly PositionAssignment[]): {
  id: string
  name: string
}[] {
  const map = new Map<string, string>()
  for (const row of rows) {
    const year = row.academic_years
    if (year?.id && year.name) map.set(year.id, year.name)
  }
  return [...map.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => b.name.localeCompare(a.name, 'id', { numeric: true }))
}
