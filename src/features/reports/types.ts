export interface ReportFilters {
  from: string
  to: string
  classIds: string[]
}

export interface ClassSummaryRow {
  class_id: string
  class_name: string
  student_count: number
  hadir: number
  sakit: number
  izin: number
  alpa: number
  pulang: number
  points_net: number
  spp_billed: number
  spp_paid: number
  spp_outstanding: number
  tahfidz_entries: number
  reports_done: number
  reports_expected: number
}

export interface AttendanceExportRow {
  student_name: string
  class_name: string | null
  hadir: number
  sakit: number
  izin: number
  alpa: number
  pulang: number
}

export interface PointExportRow {
  student_name: string
  class_name: string | null
  points_net: number
  entries: number
}

export interface SppExportRow {
  student_name: string
  class_name: string | null
  billed: number
  paid: number
  outstanding: number
}

export interface TahfidzExportRow {
  student_name: string
  class_name: string | null
  entries: number
}

export type { DapodikExportRow } from './dapodik'
