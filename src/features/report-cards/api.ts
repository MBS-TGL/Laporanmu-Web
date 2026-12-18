import { supabase } from '../../lib/supabase'
import { endOfDayInclusive } from '../../shared/utils/dateOnly'
import { achievementReportRange, type ReportAchievementRow } from './reportAchievements'
import type { TahfidzSummaryRow } from './recordSummary'
import type {
  BehaviorItem,
  MonthlyReport,
  MonthlyReportPayload,
  ReportCardClass,
  ReportCardStudent,
  ReportSnapshot,
  SchoolSettings,
  SemesterReport,
  SemesterReportPayload,
  SemesterType,
} from './types'

export interface FinalizeReportsArgs {
  kind: 'monthly' | 'semester'
  studentIds: string[]
  snapshot?: ReportSnapshot | null
  month?: number | null
  year?: number | null
  semester?: 1 | 2 | null
  academicYearId?: string | null
  reportType?: SemesterType | null
}

export async function finalizeReportCards(args: FinalizeReportsArgs): Promise<number> {
  const { data, error } = await supabase.rpc('finalize_report_cards', {
    p_kind: args.kind,
    p_student_ids: args.studentIds,
    p_snapshot: args.snapshot ?? null,
    p_month: args.month ?? null,
    p_year: args.year ?? null,
    p_semester: args.semester ?? null,
    p_academic_year_id: args.academicYearId ?? null,
    p_report_type: args.reportType ?? null,
  })
  if (error) throw error
  return (data as number) ?? 0
}

export async function unfinalizeReportCards(args: Omit<FinalizeReportsArgs, 'snapshot'>): Promise<number> {
  const { data, error } = await supabase.rpc('unfinalize_report_cards', {
    p_kind: args.kind,
    p_student_ids: args.studentIds,
    p_month: args.month ?? null,
    p_year: args.year ?? null,
    p_semester: args.semester ?? null,
    p_academic_year_id: args.academicYearId ?? null,
    p_report_type: args.reportType ?? null,
  })
  if (error) throw error
  return (data as number) ?? 0
}

// ------------------------------------------------------------
// Kelas & siswa
// ------------------------------------------------------------
export async function fetchReportCardClasses(): Promise<ReportCardClass[]> {
  const { data, error } = await supabase
    .from('classes')
    .select('id, name, grade, homeroom_employee_id, academic_year_id, homeroom_employee:employees!classes_homeroom_employee_id_fkey(name)')
    .is('deleted_at', null)
    .order('name')

  if (error) throw error
  return (data ?? []) as unknown as ReportCardClass[]
}

export async function fetchReportCardStudents(classId: string): Promise<ReportCardStudent[]> {
  const { data, error } = await supabase
    .from('students')
    .select('id, name, registration_code, nisn, gender, dorm_id, guardian_name, dorms(name)')
    .eq('class_id', classId)
    .is('deleted_at', null)
    .order('name')

  if (error) throw error
  return (data ?? []) as unknown as ReportCardStudent[]
}

// Peta siswa aktif → kelas (untuk agregasi progres dashboard/arsip)
export async function fetchAllStudentClasses(): Promise<{ id: string; class_id: string | null }[]> {
  const { data, error } = await supabase
    .from('students')
    .select('id, class_id')
    .is('deleted_at', null)

  if (error) throw error
  return (data ?? []) as { id: string; class_id: string | null }[]
}

// ------------------------------------------------------------
// Raport bulanan
// ------------------------------------------------------------
export async function fetchMonthlyRows(studentIds: string[], month: number, year: number): Promise<MonthlyReport[]> {
  if (studentIds.length === 0) return []
  const { data, error } = await supabase
    .from('student_monthly_reports')
    .select('*')
    .in('student_id', studentIds)
    .eq('month', month)
    .eq('year', year)

  if (error) throw error
  return (data ?? []) as MonthlyReport[]
}

/** Snapshot roster satu kelas/periode; dipakai agar cetak arsip tetap lengkap. */
export async function fetchMonthlySnapshotsByClass(
  classId: string,
  month: number,
  year: number,
): Promise<Pick<MonthlyReport, 'student_id' | 'snapshot'>[]> {
  const { data, error } = await supabase
    .from('student_monthly_reports')
    .select('student_id, snapshot')
    .eq('class_id', classId)
    .eq('month', month)
    .eq('year', year)

  if (error) throw error
  return (data ?? []) as Pick<MonthlyReport, 'student_id' | 'snapshot'>[]
}

/** Semua raport bulanan satu siswa (dipakai drawer detail siswa) */
export async function fetchMonthlyRowsByStudent(studentId: string): Promise<MonthlyReport[]> {
  const { data, error } = await supabase
    .from('student_monthly_reports')
    .select('*')
    .eq('student_id', studentId)
    .order('year', { ascending: false })
    .order('month', { ascending: false })

  if (error) throw error
  return (data ?? []) as MonthlyReport[]
}

export async function upsertMonthlyRows(payload: MonthlyReportPayload[]): Promise<void> {
  if (payload.length === 0) return
  const { error } = await supabase
    .from('student_monthly_reports')
    .upsert(payload, { onConflict: 'student_id,month,year' })
  if (error) throw error
}

export async function deleteMonthlyPeriod(studentIds: string[], month: number, year: number): Promise<void> {
  if (studentIds.length === 0) return
  const { error } = await supabase
    .from('student_monthly_reports')
    .delete()
    .in('student_id', studentIds)
    .eq('month', month)
    .eq('year', year)
  if (error) throw error
}

// Semua baris bulanan satu bulan (untuk progres dashboard)
export async function fetchMonthlyRowsForMonth(month: number, year: number): Promise<MonthlyReport[]> {
  const { data, error } = await supabase
    .from('student_monthly_reports')
    .select('student_id, month, year, character_score, worship_score, cleanliness_score, quran_score, language_score')
    .eq('month', month)
    .eq('year', year)

  if (error) throw error
  return (data ?? []) as MonthlyReport[]
}

// Riwayat bulanan untuk arsip, wajib dibatasi per tahun ajaran agar tidak
// menarik seluruh riwayat. Limit 5000 adalah jaring pengaman.
const ARCHIVE_ROW_LIMIT = 5000

export async function fetchAllMonthlyRows(academicYearId?: string): Promise<MonthlyReport[]> {
  let query = supabase
    .from('student_monthly_reports')
    .select('student_id, month, year, academic_year_id, class_id, musyrif_name, character_score, worship_score, cleanliness_score, quran_score, language_score')
  if (academicYearId) query = query.eq('academic_year_id', academicYearId)
  const { data, error } = await query
    .order('year', { ascending: false })
    .order('month', { ascending: false })
    .limit(ARCHIVE_ROW_LIMIT)

  if (error) throw error
  return (data ?? []) as MonthlyReport[]
}

// ------------------------------------------------------------
// Raport semester
// ------------------------------------------------------------
export async function fetchSemesterRows(
  studentIds: string[],
  reportType: SemesterType,
  semester: 1 | 2,
  academicYearId: string,
): Promise<SemesterReport[]> {
  if (studentIds.length === 0) return []
  const { data, error } = await supabase
    .from('student_semester_reports')
    .select('*')
    .in('student_id', studentIds)
    .eq('report_type', reportType)
    .eq('semester', semester)
    .eq('academic_year_id', academicYearId)

  if (error) throw error
  return (data ?? []) as SemesterReport[]
}

export async function fetchSemesterSnapshotsByClass(
  classId: string,
  reportType: SemesterType,
  semester: 1 | 2,
  academicYearId: string,
): Promise<Pick<SemesterReport, 'student_id' | 'snapshot'>[]> {
  const { data, error } = await supabase
    .from('student_semester_reports')
    .select('student_id, snapshot')
    .eq('class_id', classId)
    .eq('report_type', reportType)
    .eq('semester', semester)
    .eq('academic_year_id', academicYearId)

  if (error) throw error
  return (data ?? []) as Pick<SemesterReport, 'student_id' | 'snapshot'>[]
}

export async function upsertSemesterRows(payload: SemesterReportPayload[]): Promise<void> {
  if (payload.length === 0) return
  const { error } = await supabase
    .from('student_semester_reports')
    .upsert(payload, { onConflict: 'student_id,report_type,semester,academic_year_id' })
  if (error) throw error
}

export async function deleteSemesterPeriod(
  studentIds: string[],
  reportType: SemesterType,
  semester: 1 | 2,
  academicYearId: string,
): Promise<void> {
  if (studentIds.length === 0) return
  const { error } = await supabase
    .from('student_semester_reports')
    .delete()
    .in('student_id', studentIds)
    .eq('report_type', reportType)
    .eq('semester', semester)
    .eq('academic_year_id', academicYearId)
  if (error) throw error
}

export async function fetchAllSemesterRows(
  reportType: SemesterType,
  academicYearId?: string,
): Promise<SemesterReport[]> {
  let query = supabase
    .from('student_semester_reports')
    .select('student_id, report_type, semester, academic_year_id, class_id, scores')
    .eq('report_type', reportType)
  if (academicYearId) query = query.eq('academic_year_id', academicYearId)
  const { data, error } = await query.limit(ARCHIVE_ROW_LIMIT)

  if (error) throw error
  return (data ?? []) as SemesterReport[]
}

// ------------------------------------------------------------
// Catatan perilaku bulan berjalan (feed dari modul Poin Santri)
// ------------------------------------------------------------
export async function fetchBehaviorForMonth(
  studentIds: string[],
  startDate: string,
  endDate: string,
): Promise<BehaviorItem[]> {
  if (studentIds.length === 0) return []
  const { data, error } = await supabase
    .from('reports')
    .select('student_id, points, notes, reported_at, rule:point_rules(name)')
    .in('student_id', studentIds)
    .gte('reported_at', startDate)
    .lte('reported_at', endOfDayInclusive(endDate))
    .order('reported_at', { ascending: false })

  if (error) throw error
  return (data ?? []).map((row) => {
    const r = row as unknown as {
      student_id: string
      points: number
      notes: string | null
      reported_at: string
      rule?: { name: string } | null
    }
    return {
      student_id: r.student_id,
      points: r.points,
      notes: r.notes,
      reported_at: r.reported_at,
      rule_name: r.rule?.name ?? null,
    }
  })
}

export type ReportAchievementFilter =
  | { month: number; year: number }
  | { academicYearId: string }

/**
 * Prestasi terstruktur (`student_achievements`) untuk periode rapor.
 * Bulanan memakai rentang bulan terpilih + bulan sebelumnya; Rapor Umum
 * memakai tahun ajaran (satu baris = satu periode semester, terisi otomatis
 * oleh `guard_year`).
 */
export async function fetchReportAchievements(
  studentIds: string[],
  filter: ReportAchievementFilter,
): Promise<ReportAchievementRow[]> {
  if (studentIds.length === 0) return []
  let query = supabase
    .from('student_achievements')
    .select('id, student_id, title, category, level, rank, achieved_at, organizer')
    .in('student_id', studentIds)
    .is('deleted_at', null)
    .order('achieved_at', { ascending: false })

  if ('month' in filter) {
    const { from, to } = achievementReportRange(filter.year, filter.month)
    query = query.gte('achieved_at', from).lte('achieved_at', to)
  } else {
    query = query.eq('academic_year_id', filter.academicYearId)
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as unknown as ReportAchievementRow[]
}

// ------------------------------------------------------------
// Rekap setoran hafalan bulan berjalan (feed dari modul Halaqah/Tahfidz)
// Read-only: hanya dibaca untuk membantu musyrif, tidak pernah disimpan balik.
// ------------------------------------------------------------
export async function fetchTahfidzForRange(
  studentIds: string[],
  startDate: string,
  endDate: string,
): Promise<TahfidzSummaryRow[]> {
  if (studentIds.length === 0) return []
  const { data, error } = await supabase
    .from('tahfidz_records')
    .select('student_id, kind, recorded_at')
    .in('student_id', studentIds)
    .is('deleted_at', null)
    .gte('recorded_at', startDate)
    .lte('recorded_at', endDate)

  if (error) throw error
  return (data ?? []) as TahfidzSummaryRow[]
}

// ------------------------------------------------------------
// Profil sekolah
// ------------------------------------------------------------
export async function fetchSchoolSettings(): Promise<SchoolSettings> {
  const { data, error } = await supabase.rpc('current_school_settings').maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Profil sekolah belum diatur')
  return data as SchoolSettings
}

export async function upsertSchoolSettings(values: SchoolSettings): Promise<void> {
  const { error } = await supabase.rpc('save_school_settings', { p_values: values })
  if (error) throw error
}
