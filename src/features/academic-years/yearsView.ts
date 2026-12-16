import type { AcademicYear, YearSort } from './types'
import { semesterLabel } from './yearMeta'

export interface YearViewFilter {
  search: string
  curriculum?: string
  onlyActive: boolean
  onlyLocked: boolean
  sortBy?: YearSort
}

export function selectYears(all: AcademicYear[], filter: YearViewFilter): AcademicYear[] {
  const q = filter.search.trim().toLowerCase()
  const data = all.filter((year) => {
    if (
      q &&
      !`${year.name} ${year.curriculum ?? ''} ${semesterLabel(year.semester)} ${year.semester ?? ''}`
        .toLowerCase()
        .includes(q)
    ) {
      return false
    }
    if (filter.curriculum && (year.curriculum ?? '') !== filter.curriculum) return false
    if (filter.onlyActive && !year.is_active) return false
    if (filter.onlyLocked && !year.is_locked) return false
    return true
  })

  const cmpName = (a: AcademicYear, b: AcademicYear) => b.name.localeCompare(a.name, 'id')
  const cmpStart = (a: AcademicYear, b: AcademicYear) =>
    (b.start_date ?? '').localeCompare(a.start_date ?? '') || cmpName(a, b)
  const cmpEnd = (a: AcademicYear, b: AcademicYear) =>
    (b.end_date ?? '').localeCompare(a.end_date ?? '') || cmpName(a, b)

  const comparators: Record<YearSort, (a: AcademicYear, b: AcademicYear) => number> = {
    name_asc: (a, b) => cmpName(b, a),
    name_desc: cmpName,
    start_asc: (a, b) => cmpStart(b, a),
    start_desc: cmpStart,
    end_asc: (a, b) => cmpEnd(b, a),
    end_desc: cmpEnd,
  }

  return [...data].sort(comparators[filter.sortBy ?? 'name_desc'])
}
