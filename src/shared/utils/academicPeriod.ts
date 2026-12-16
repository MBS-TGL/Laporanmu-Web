export interface AcademicPeriodLike {
  id: string
  name: string
  semester?: string | null
  start_date?: string | null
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

export function academicPeriodLabel(period: AcademicPeriodLike): string {
  const semester = period.semester ? semesterLabel(period.semester) : ''
  const name = period.name.trim()
  if (!semester || semester === '-') return name
  if (name.toLowerCase().includes(semester.toLowerCase())) return name
  return `${name} ${semester}`
}

function semesterRank(value: string | null | undefined): number {
  const key = value?.trim().toLowerCase()
  if (key === 'odd' || key === 'ganjil' || key === '1' || key === 'semester 1' || key === 'semester ganjil') {
    return 0
  }
  if (key === 'even' || key === 'genap' || key === '2' || key === 'semester 2' || key === 'semester genap') {
    return 1
  }
  return 2
}

export function compareAcademicPeriods(a: AcademicPeriodLike, b: AcademicPeriodLike): number {
  if (a.start_date && b.start_date && a.start_date !== b.start_date) {
    return a.start_date < b.start_date ? -1 : 1
  }
  const byName = a.name.localeCompare(b.name, 'id', { numeric: true })
  if (byName !== 0) return byName
  return semesterRank(a.semester) - semesterRank(b.semester)
}

/** Periode tepat sebelum `currentId` pada urutan kronologis, atau undefined bila tidak ada. */
export function previousAcademicPeriod<T extends AcademicPeriodLike>(
  periods: readonly T[],
  currentId?: string,
): T | undefined {
  if (!currentId || periods.length === 0) return undefined
  const sorted = [...periods].sort(compareAcademicPeriods)
  const index = sorted.findIndex((period) => period.id === currentId)
  if (index <= 0) return undefined
  return sorted[index - 1]
}
