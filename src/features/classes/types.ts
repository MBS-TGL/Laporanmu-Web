/** Urutan sort halaman kelas — pasangan [asc, desc] di components/ClassColumns SORT_PAIRS */
export type ClassSort = 'name_asc' | 'name_desc' | 'grade_asc' | 'grade_desc' | 'count_desc' | 'count_asc'

export interface ClassRow {
  id: string
  name: string
  grade: string | null
  major: string | null
  homeroom_employee_id: string | null
  academic_year_id: string | null
  program_id?: string | null
  created_at?: string
  deleted_at?: string | null
  students?: { count: number }[] | { count: number } | null
  homeroom_employee?: { name: string } | null
  academic_year?: { name: string } | null
  program?: { name: string } | null
}

export interface ClassFormValues {
  name: string
  grade: string
  major?: string
  academic_year_id: string
  homeroom_employee_id?: string
  program_id?: string
}

/** Program kelas khusus (0113). Opsional, flag `module.icp`. */
export interface ClassProgram {
  id: string
  name: string
  code: string | null
  level: string | null
  description: string | null
  is_active: boolean
  deleted_at: string | null
}

export interface ClassProgramFormValues {
  name: string
  code?: string
  level?: string
  description?: string
  is_active: boolean
}

/** Urutan sort tab Program — pasangan [asc, desc] di PROGRAM_SORT_PAIRS */
export type ProgramSort =
  | 'name_asc'
  | 'name_desc'
  | 'level_asc'
  | 'level_desc'
  | 'status_asc'
  | 'status_desc'

export const PROGRAM_SORT_OPTIONS: { value: ProgramSort; label: string }[] = [
  { value: 'name_asc', label: 'Nama A–Z' },
  { value: 'name_desc', label: 'Nama Z–A' },
  { value: 'level_asc', label: 'Tingkat rendah–tinggi' },
  { value: 'level_desc', label: 'Tingkat tinggi–rendah' },
  { value: 'status_asc', label: 'Aktif dulu' },
  { value: 'status_desc', label: 'Nonaktif dulu' },
]

/** Peta kolom tabel → pasangan nilai sort (dipakai header & kartu) */
export const PROGRAM_SORT_PAIRS = {
  name: ['name_asc', 'name_desc'],
  level: ['level_asc', 'level_desc'],
  status: ['status_asc', 'status_desc'],
} as const

export interface ClassFilters {
  search?: string
  academicYearId?: string
  page: number
  pageSize: number
}

// ── class_subjects ──────────────────────────────────────────

export interface ClassSubject {
  id: string
  class_id: string
  subject_id: string
  employee_id: string | null
  academic_year_id: string
  kkm_override: number | null
  deleted_at: string | null
  created_at?: string
  updated_at?: string
  subjects?: { id: string; name: string; code: string | null; kkm: number | null; weekly_hours: number } | null
  employees?: { id: string; name: string } | null
  classes?: { id: string; name: string; grade: string | null } | null
}

export interface ClassSubjectRow {
  subject_id: string
  employee_id: string | null
  kkm_override: number | null
}
