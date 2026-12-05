import { academicYearFromMonth } from './constants'

export interface ArchiveReportRow {
  student_id: string
  academic_year_id?: string | null
  class_id?: string | null
  month?: number
  year?: number
}

/**
 * Kelas histogram sebuah baris arsip: utamakan snapshot `class_id` yang
 * disimpan saat rapor dibuat (0087), fallback ke peta kelas saat ini.
 * Snapshot inilah yang membuat arsip 2026/2027 tetap menunjuk kelas VII
 * walau santri sudah naik ke VIII.
 */
export function resolveArchiveClassId(
  row: ArchiveReportRow,
  studentClassMap: Map<string, string | null | undefined>,
): string | null {
  return row.class_id ?? studentClassMap.get(row.student_id) ?? null
}

/**
 * Tahun ajaran pemilik baris. Baris lama tanpa `academic_year_id` ditebak
 * dari bulan (Juli = tahun ajaran baru) lalu dipetakan ke id lewat nama.
 */
export function resolveArchiveYearId(
  row: ArchiveReportRow,
  yearIdByName: Map<string, string>,
): string | null {
  if (row.academic_year_id) return row.academic_year_id
  if (typeof row.month !== 'number' || typeof row.year !== 'number') return null
  return yearIdByName.get(academicYearFromMonth(row.month, row.year)) ?? null
}

/** Apakah baris lolos filter tahun (null = semua tahun). */
export function matchesYearFilter(yearId: string | null, filter: string | undefined): boolean {
  return !filter || yearId === filter
}
