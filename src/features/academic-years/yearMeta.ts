import type { Semester, YearSort } from './types'

export const SEMESTER_OPTIONS: { value: Semester; label: string }[] = [
  { value: 'Odd', label: 'Ganjil' },
  { value: 'Even', label: 'Genap' },
]

export const YEAR_SORT_PAIRS = {
  name: ['name_asc', 'name_desc'] as [YearSort, YearSort],
  start_date: ['start_asc', 'start_desc'] as [YearSort, YearSort],
  end_date: ['end_asc', 'end_desc'] as [YearSort, YearSort],
}

/** Nilai semester di DB tetap 'Odd'/'Even'; label UI selalu Ganjil/Genap. */
export function semesterLabel(value: string | null | undefined): string {
  if (!value) return '-'
  const key = value.trim().toLowerCase()
  if (key === 'odd' || key === 'ganjil' || key === '1' || key === 'semester 1' || key === 'semester ganjil') {
    return 'Ganjil'
  }
  if (key === 'even' || key === 'genap' || key === '2' || key === 'semester 2' || key === 'semester genap') {
    return 'Genap'
  }
  return value
}

export function normalizeSemester(value: string): Semester | null {
  const key = value.trim().toLowerCase()
  if (key === 'odd' || key === 'ganjil' || key === '1' || key === 'semester 1' || key === 'semester ganjil') {
    return 'Odd'
  }
  if (key === 'even' || key === 'genap' || key === '2' || key === 'semester 2' || key === 'semester genap') {
    return 'Even'
  }
  return null
}

export function formatYearDate(value: string | null | undefined): string {
  if (!value) return '-'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '-'
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

/** Format tanggal untuk ekspor/impor: dd/mm/yyyy. */
export function formatDateDmy(value: string | null | undefined): string {
  if (!value) return ''
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return value
  return `${match[3]}/${match[2]}/${match[1]}`
}
