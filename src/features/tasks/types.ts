export type TaskSeverity = 'error' | 'warning' | 'info'

export type TaskModule =
  | 'system'
  | 'finance'
  | 'boarding'
  | 'academic'
  | 'library'
  | 'counseling'

/** Ikon per tugas (bukan per modul) — modul system memuat beberapa jenis masalah berbeda. */
export type TaskIcon =
  | 'attendance'
  | 'phone'
  | 'homeroom'
  | 'class'
  | 'calendar'
  | 'finance'
  | 'admission'
  | 'report'
  | 'absent'
  | 'library'
  | 'counseling'

export interface TaskSnapshot {
  spp: { outstanding: number; arrears_count: number }
  ppdb: Record<string, number>
  reports: { classes_missing: number; classes_partial: number; month: number; year: number }
  attendance: { classes_missing_today: number; students_absent_today: number }
  library: { overdue: number; active: number }
  counseling: { urgent: number }
  students: { no_class: number; no_phone: number }
  classes: { no_homeroom: number }
  academic_years: { active_count: number }
}

export interface TaskItem {
  key: string
  title: string
  description: string
  count: number
  severity: TaskSeverity
  module: TaskModule
  icon: TaskIcon
  route: string
  actionLabel: string
  flag?: string
  perm?: string
}
