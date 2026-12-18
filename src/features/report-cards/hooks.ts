import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import {
  deleteMonthlyPeriod,
  deleteSemesterPeriod,
  fetchAllMonthlyRows,
  fetchAllSemesterRows,
  fetchAllStudentClasses,
  fetchBehaviorForMonth,
  fetchMonthlyRows,
  fetchMonthlyRowsForMonth,
  fetchMonthlySnapshotsByClass,
  fetchReportAchievements,
  fetchReportCardClasses,
  fetchReportCardStudents,
  fetchSchoolSettings,
  fetchSemesterRows,
  fetchSemesterSnapshotsByClass,
  fetchTahfidzForRange,
  finalizeReportCards,
  unfinalizeReportCards,
  upsertMonthlyRows,
  upsertSchoolSettings,
  upsertSemesterRows,
} from './api'
import type { FinalizeReportsArgs, ReportAchievementFilter } from './api'
import { logAudit } from '../../shared/utils/auditLogger'
import { mergeMonthlyRows, mergeSemesterRows } from './savePayloads'
import type {
  MonthlyReport,
  MonthlyReportPayload,
  SchoolSettings,
  SemesterReport,
  SemesterReportPayload,
  SemesterType,
} from './types'

export type SaveRowsArgs<P> = {
  payloads: P[]
  silent?: boolean
  queryKey?: QueryKey
}

/**
 * Sidik jari daftar id untuk query key.
 *
 * Dulu key memakai `studentIds.length` + `studentIds[0]`. Dua rombel berbeda
 * dengan jumlah santri sama dan id pertama sama akan berbagi satu entri cache,
 * sementara `queryFn` menutup array yang lain — hasilnya data kelas yang salah
 * tampil. Sidik jari ini unik per isi daftar, dan stabil selama isinya sama.
 *
 * Sidik jari dipakai sebagai string (bukan array id) agar key tetap pendek dan
 * perbandingan TanStack Query tidak menyalin ratusan elemen tiap render.
 */
function idsFingerprint(ids: string[]): string {
  return `${ids.length}:${ids[0] ?? ''}:${ids[ids.length - 1] ?? ''}:${ids.join(',')}`
}

/**
 * Key daftar baris rapor. Diekspor karena `InputPage` memakainya untuk
 * `setQueryData` setelah simpan — kalau key di sana dibangun manual, bentuknya
 * bisa menyimpang dari hook dan data hasil simpan tidak pernah masuk cache.
 */
export function monthlyRowsKey(studentIds: string[], year: number, month: number): QueryKey {
  return ['report-cards', 'monthly', year, month, idsFingerprint(studentIds)]
}

export function semesterRowsKey(
  studentIds: string[],
  reportType: SemesterType,
  semester: 1 | 2,
  academicYearId: string | undefined,
): QueryKey {
  return ['report-cards', 'semester', reportType, semester, academicYearId, idsFingerprint(studentIds)]
}

export function useReportCardClasses() {
  return useQuery({
    queryKey: ['report-cards', 'classes'],
    queryFn: fetchReportCardClasses,
    staleTime: 60_000,
  })
}

export function useReportCardStudents(classId: string | undefined) {
  return useQuery({
    queryKey: ['report-cards', 'students', classId],
    queryFn: () => fetchReportCardStudents(classId as string),
    enabled: !!classId,
  })
}

export function useAllStudentClasses() {
  return useQuery({
    queryKey: ['report-cards', 'student-classes'],
    queryFn: fetchAllStudentClasses,
    staleTime: 60_000,
  })
}

export function useMonthlySnapshotsByClass(
  classId: string | null,
  month: number,
  year: number,
) {
  return useQuery({
    queryKey: ['report-cards', 'monthly-snapshots', classId, year, month],
    queryFn: () => fetchMonthlySnapshotsByClass(classId as string, month, year),
    enabled: Boolean(classId),
  })
}

export function useSemesterSnapshotsByClass(
  classId: string | null,
  reportType: SemesterType,
  semester: 1 | 2,
  academicYearId: string | null,
) {
  return useQuery({
    queryKey: ['report-cards', 'semester-snapshots', classId, reportType, semester, academicYearId],
    queryFn: () =>
      fetchSemesterSnapshotsByClass(
        classId as string,
        reportType,
        semester,
        academicYearId as string,
      ),
    enabled: Boolean(classId && academicYearId),
  })
}

export function useMonthlyRows(studentIds: string[], month: number, year: number) {
  return useQuery({
    queryKey: monthlyRowsKey(studentIds, year, month),
    queryFn: () => fetchMonthlyRows(studentIds, month, year),
    enabled: studentIds.length > 0,
  })
}

export function useMonthlyRowsForMonth(month: number, year: number) {
  return useQuery({
    queryKey: ['report-cards', 'monthly-overview', year, month],
    queryFn: () => fetchMonthlyRowsForMonth(month, year),
  })
}

export function useAllMonthlyRows(academicYearId?: string) {
  return useQuery({
    queryKey: ['report-cards', 'monthly-all', academicYearId ?? 'all'],
    queryFn: () => fetchAllMonthlyRows(academicYearId),
    enabled: Boolean(academicYearId),
  })
}

export function useSemesterRows(
  studentIds: string[],
  reportType: SemesterType,
  semester: 1 | 2,
  academicYearId: string | undefined,
) {
  return useQuery({
    queryKey: semesterRowsKey(studentIds, reportType, semester, academicYearId),
    queryFn: () => fetchSemesterRows(studentIds, reportType, semester, academicYearId as string),
    enabled: studentIds.length > 0 && !!academicYearId,
  })
}

export function useAllSemesterRows(reportType: SemesterType, academicYearId?: string) {
  return useQuery({
    queryKey: ['report-cards', 'semester-overview', reportType, academicYearId ?? 'all'],
    queryFn: () => fetchAllSemesterRows(reportType, academicYearId),
    enabled: Boolean(academicYearId),
  })
}

export function useBehaviorForMonth(studentIds: string[], startDate: string, endDate: string) {
  return useQuery({
    queryKey: ['report-cards', 'behavior', startDate, endDate, idsFingerprint(studentIds)],
    queryFn: () => fetchBehaviorForMonth(studentIds, startDate, endDate),
    enabled: studentIds.length > 0,
  })
}

/**
 * Prestasi terstruktur satu periode rapor. Key berada di bawah prefiks
 * `['achievements']` supaya invalidasi mutation Rekap Prestasi langsung
 * menyegarkan rapor tanpa reload.
 */
export function useReportAchievements(
  studentIds: string[],
  filter: ReportAchievementFilter | null,
  enabled = true,
) {
  const filterKey = !filter
    ? 'none'
    : 'month' in filter
      ? `${filter.year}-${filter.month}`
      : filter.academicYearId || 'none'
  return useQuery({
    queryKey: ['achievements', 'report', filterKey, idsFingerprint(studentIds)],
    queryFn: () => fetchReportAchievements(studentIds, filter as ReportAchievementFilter),
    enabled: enabled && studentIds.length > 0 && Boolean(filter),
  })
}

/**
 * Setoran hafalan satu rentang tanggal (bulan periode raport).
 * Read-only, dipakai rekap di drawer Data Pendukung.
 */
export function useTahfidzForRange(studentIds: string[], startDate: string, endDate: string) {
  return useQuery({
    queryKey: ['report-cards', 'tahfidz-range', startDate, endDate, idsFingerprint(studentIds)],
    queryFn: () => fetchTahfidzForRange(studentIds, startDate, endDate),
    enabled: studentIds.length > 0,
  })
}

export function useSaveMonthly() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ payloads }: SaveRowsArgs<MonthlyReportPayload>) => upsertMonthlyRows(payloads),
    onSuccess: (_data, { payloads, silent, queryKey }) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'student_monthly_reports',
        newData: { upserted: payloads.length, month: payloads[0]?.month, year: payloads[0]?.year },
      })
      if (queryKey) {
        const cached = qc.getQueryData<MonthlyReport[]>(queryKey)
        if (cached) qc.setQueryData<MonthlyReport[]>(queryKey, mergeMonthlyRows(cached, payloads))
        else void qc.invalidateQueries({ queryKey })
      }
      if (!silent) void qc.invalidateQueries({ queryKey: ['report-cards'] })
    },
  })
}

export function useSaveSemester() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ payloads }: SaveRowsArgs<SemesterReportPayload>) => upsertSemesterRows(payloads),
    onSuccess: (_data, { payloads, silent, queryKey }) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'student_semester_reports',
        newData: {
          upserted: payloads.length,
          report_type: payloads[0]?.report_type,
          semester: payloads[0]?.semester,
        },
      })
      if (queryKey) {
        const cached = qc.getQueryData<SemesterReport[]>(queryKey)
        if (cached) qc.setQueryData<SemesterReport[]>(queryKey, mergeSemesterRows(cached, payloads))
        else void qc.invalidateQueries({ queryKey })
      }
      if (!silent) void qc.invalidateQueries({ queryKey: ['report-cards'] })
    },
  })
}

export function useResetMonthlyPeriod() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ studentIds, month, year }: { studentIds: string[]; month: number; year: number }) =>
      deleteMonthlyPeriod(studentIds, month, year),
    onSuccess: (_data, vars) => {
      void logAudit({
        action: 'DELETE',
        source: 'OPERATIONAL',
        tableName: 'student_monthly_reports',
        newData: { studentIds: vars.studentIds.length, month: vars.month, year: vars.year },
      })
      void qc.invalidateQueries({ queryKey: ['report-cards'] })
    },
  })
}

export function useResetSemesterPeriod() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      studentIds,
      reportType,
      semester,
      academicYearId,
    }: {
      studentIds: string[]
      reportType: SemesterType
      semester: 1 | 2
      academicYearId: string
    }) => deleteSemesterPeriod(studentIds, reportType, semester, academicYearId),
    onSuccess: (_data, vars) => {
      void logAudit({
        action: 'DELETE',
        source: 'OPERATIONAL',
        tableName: 'student_semester_reports',
        newData: {
          studentIds: vars.studentIds.length,
          report_type: vars.reportType,
          semester: vars.semester,
        },
      })
      void qc.invalidateQueries({ queryKey: ['report-cards'] })
    },
  })
}

export function useFinalizeReports() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: FinalizeReportsArgs) => finalizeReportCards(args),
    onSuccess: (count, args) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: args.kind === 'monthly' ? 'student_monthly_reports' : 'student_semester_reports',
        newData: { finalized: count, kind: args.kind, month: args.month, year: args.year, semester: args.semester },
      })
      void qc.invalidateQueries({ queryKey: ['report-cards'] })
    },
  })
}

export function useUnfinalizeReports() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: Omit<FinalizeReportsArgs, 'snapshot'>) => unfinalizeReportCards(args),
    onSuccess: (count, args) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: args.kind === 'monthly' ? 'student_monthly_reports' : 'student_semester_reports',
        newData: { unfinalized: count, kind: args.kind },
      })
      void qc.invalidateQueries({ queryKey: ['report-cards'] })
    },
  })
}

export function useSchoolSettings() {
  return useQuery({
    queryKey: ['school-settings'],
    queryFn: fetchSchoolSettings,
    staleTime: 60_000,
  })
}

export function useSaveSchoolSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ values }: { values: SchoolSettings; updatedBy: string | null }) =>
      upsertSchoolSettings(values),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['school-settings'] })
    },
  })
}
