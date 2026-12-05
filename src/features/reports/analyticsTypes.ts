export interface AnalyticsAttendanceMonth {
  year: number
  month: number
  hadir: number
  sakit: number
  izin: number
  alpa: number
  pulang: number
}

export interface AnalyticsPointsMonth {
  year: number
  month: number
  positive: number
  negative: number
}

export interface AnalyticsReportRow {
  class_id: string | null
  class_name: string | null
  filled: number
  complete: number
}

export interface AnalyticsOverview {
  entity_id: string | null
  academic_year_id: string | null
  refreshed_at: string | null
  enrollment?: {
    total: number
    by_status: Record<string, number>
  }
  attendance?: AnalyticsAttendanceMonth[]
  points?: AnalyticsPointsMonth[]
  finance?: {
    billed: number
    paid: number
    outstanding: number
  }
  reports?: AnalyticsReportRow[]
}
