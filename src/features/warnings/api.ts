import { supabase } from '../../lib/supabase'

export interface StudentWarning {
  student_id: string
  student_name: string
  class_name: string | null
  dorm_name: string | null
  total_points: number
  attendance_pct: number | null
  attendance_recorded: number
  risk_score: number
  reasons: string[]
}

export interface WarningFilters {
  days: number
  classIds: string[]
}

export interface RiskTrendPoint {
  day: string
  violations: number
  absences: number
  health_visits: number
  total: number
}

export async function fetchStudentWarnings(filters: WarningFilters): Promise<StudentWarning[]> {
  const { data, error } = await supabase.rpc('student_warnings', {
    p_days: filters.days,
    p_class_ids: filters.classIds.length > 0 ? filters.classIds : null,
  })
  if (error) throw error
  return (data ?? []) as StudentWarning[]
}

export async function fetchRiskTrend(filters: WarningFilters): Promise<RiskTrendPoint[]> {
  const { data, error } = await supabase.rpc('risk_trend', {
    p_days: filters.days,
    p_class_ids: filters.classIds.length > 0 ? filters.classIds : null,
  })
  if (error) throw error
  return ((data ?? []) as RiskTrendPoint[]).map((row) => ({
    ...row,
    violations: Number(row.violations),
    absences: Number(row.absences),
    health_visits: Number(row.health_visits),
    total: Number(row.total),
  }))
}
