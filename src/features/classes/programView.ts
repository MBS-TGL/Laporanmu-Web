import type { ClassProgram, ProgramSort } from './types'

export type ProgramStatusFilter = 'active' | 'inactive' | undefined

export interface ProgramQuery {
  search: string
  status: ProgramStatusFilter
  sortBy: ProgramSort
}

/**
 * Filter + urut daftar program di memori. Program hanya belasan baris, jadi
 * halaman memuat-semua dan menyaring di klien (pola `useAllClasses`).
 */
export function selectPrograms(
  programs: ClassProgram[],
  { search, status, sortBy }: ProgramQuery,
): ClassProgram[] {
  const q = search.trim().toLowerCase()
  const data = programs.filter((p) => {
    if (q && !`${p.name} ${p.code ?? ''} ${p.level ?? ''}`.toLowerCase().includes(q)) return false
    if (status === 'active' && !p.is_active) return false
    if (status === 'inactive' && p.is_active) return false
    return true
  })

  const cmpName = (a: ClassProgram, b: ClassProgram) => a.name.localeCompare(b.name, 'id')
  const cmpLevel = (a: ClassProgram, b: ClassProgram) =>
    (a.level ?? '').localeCompare(b.level ?? '', 'id', { numeric: true }) || cmpName(a, b)
  const cmpStatus = (a: ClassProgram, b: ClassProgram) =>
    Number(b.is_active) - Number(a.is_active) || cmpName(a, b)

  const comparators: Record<ProgramSort, (a: ClassProgram, b: ClassProgram) => number> = {
    name_asc: cmpName,
    name_desc: (a, b) => cmpName(b, a),
    level_asc: cmpLevel,
    level_desc: (a, b) => cmpLevel(b, a),
    status_asc: cmpStatus,
    status_desc: (a, b) => cmpStatus(b, a),
  }
  return [...data].sort(comparators[sortBy])
}
