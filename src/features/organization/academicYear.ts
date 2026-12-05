import dayjs, { type Dayjs } from 'dayjs'

/**
 * Awal tahun ajaran dari namanya ("2026/2027" → 1 Juli 2026), mengikuti
 * konvensi `resolve_academic_year` di DB: Juli sampai Juni.
 *
 * Mengembalikan null bila nama tidak berpola tahun. Pemanggil tidak boleh
 * menebak, karena nilai ini menentukan lulus/tidaknya `check_assignment_year`.
 */
export function academicYearStart(name: string): Dayjs | null {
  const startYear = Number(String(name).slice(0, 4))
  if (!Number.isInteger(startYear) || startYear < 1900 || startYear > 2200) return null
  return dayjs(`${startYear}-07-01`)
}

/** Apakah tanggal masih berada di tahun ajaran bernama `name`. */
export function isInAcademicYear(date: Dayjs, name: string): boolean {
  const start = academicYearStart(name)
  if (!start) return false
  return !date.isBefore(start) && date.isBefore(start.add(1, 'year'))
}
