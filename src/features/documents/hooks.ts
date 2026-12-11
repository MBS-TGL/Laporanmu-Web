import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { AcademicYear } from '../academic-years/types'
import {
  createCocurricularActivity,
  createSubDim,
  deleteCocurricularActivity,
  deleteSubDim,
  fetchAllSubDims,
  fetchClassCocurricularMeetings,
  fetchCocurricularActivities,
  fetchCocurricularDims,
  fetchCocurricularMeetingScores,
  fetchCocurricularScores,
  fetchCocurricularStats,
  fetchProfileDimensions,
  fetchSubDims,
  moveSubDim,
  saveCocurricularDims,
  saveCocurricularMeetingScores,
  saveCocurricularScores,
  updateCocurricularActivity,
  updateSubDim,
  type ActivityInput,
  type CocurricularMeetingInput,
  type CocurricularScoreInput,
  type DimensionUpdate,
} from './api'
import { pickActiveDimensions } from './dimensions'

/** Tahun ajaran aktif untuk dokumen (raport, yudisium). */
export async function fetchActiveAcademicYear(): Promise<AcademicYear | null> {
  const { data, error } = await supabase
    .from('academic_years')
    .select('*')
    .eq('is_active', true)
    .is('deleted_at', null)
    .order('start_date', { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return (data as unknown as AcademicYear) ?? null
}

export async function fetchAllAcademicYears(): Promise<AcademicYear[]> {
  const { data, error } = await supabase
    .from('academic_years')
    .select('*')
    .is('deleted_at', null)
    .order('start_date', { ascending: false, nullsFirst: false })
  if (error) throw error
  return (data ?? []) as unknown as AcademicYear[]
}

export function useActiveAcademicYear() {
  return useQuery({
    queryKey: ['academic-years', 'active'],
    queryFn: fetchActiveAcademicYear,
    staleTime: 5 * 60_000,
  })
}

export function useAcademicYearsList() {
  return useQuery({
    queryKey: ['academic-years', 'all-docs'],
    queryFn: fetchAllAcademicYears,
    staleTime: 5 * 60_000,
  })
}

// ─── Data semester bersama (rapor/khs/transcript) ───────────────────────────

import { fetchClassSubjectsBrief, fetchSemesterScoresForClass, fetchClassStudents } from '../grades/api'
import type { ClassSubjectInfo } from '../grades/types'
import type { AssessmentStudent } from '../grades/types'

export interface DocSubjectRow {
  cs: ClassSubjectInfo
}

export function useDocClassSubjects(_classId: string | undefined, ayId: string | undefined) {
  return useQuery({
    queryKey: ['doc-class-subjects', ayId],
    queryFn: () => fetchClassSubjectsBrief(ayId!),
    enabled: Boolean(ayId),
  })
}

export function useDocStudents(classId: string | undefined) {
  return useQuery({
    queryKey: ['doc-students', classId],
    queryFn: () => fetchClassStudents(classId!),
    enabled: Boolean(classId),
  })
}

export function useDocSemesterScores(
  classId: string | undefined,
  ayId: string | undefined,
  semester: 1 | 2,
) {
  return useQuery({
    queryKey: ['doc-semester-scores', classId, ayId, semester],
    queryFn: () => fetchSemesterScoresForClass(classId!, ayId!, semester),
    enabled: Boolean(classId) && Boolean(ayId),
  })
}

export type { AssessmentStudent }

// ─── Dimensi kokurikuler (tab di halaman ini) ───────────────────────────────
// Audit create/update/delete ada di dalam api (pola documents/api) — hooks
// cukup invalidate supaya tidak dobel log.

export function useCocurricularDims() {
  return useQuery({
    queryKey: ['cocurricular-dims'],
    queryFn: fetchCocurricularDims,
  })
}

export function useSaveDims() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (rows: DimensionUpdate[]) => saveCocurricularDims(rows),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['cocurricular-dims'] })
      void qc.invalidateQueries({ queryKey: ['profile-dimensions'] })
      void qc.invalidateQueries({ queryKey: ['cocurricular-stats'] })
    },
  })
}

export function useCocurricularStats() {
  return useQuery({
    queryKey: ['cocurricular-stats'],
    queryFn: fetchCocurricularStats,
    staleTime: 30_000,
  })
}

// ─── Sub dimensi (modal Kelola) ─────────────────────────────────────────────

function invalidateSubDims(qc: ReturnType<typeof useQueryClient>, dimensionCode: string) {
  void qc.invalidateQueries({ queryKey: ['cocurricular-sub-dims', dimensionCode] })
  void qc.invalidateQueries({ queryKey: ['profile-dimensions'] })
  void qc.invalidateQueries({ queryKey: ['cocurricular-stats'] })
}

export function useSubDims(dimensionCode: string | null) {
  return useQuery({
    queryKey: ['cocurricular-sub-dims', dimensionCode],
    queryFn: () => fetchSubDims(dimensionCode as string),
    enabled: Boolean(dimensionCode),
  })
}

export function useCreateSubDim() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: { dimension_code: string; name: string; description: string }) =>
      createSubDim(values),
    onSuccess: (_data, values) => invalidateSubDims(qc, values.dimension_code),
  })
}

export function useUpdateSubDim() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (vars: {
      id: string
      dimensionCode: string
      values: { name: string; description: string; is_active: boolean }
    }) => updateSubDim(vars.id, vars.values),
    onSuccess: (_data, vars) => invalidateSubDims(qc, vars.dimensionCode),
  })
}

export function useDeleteSubDim() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (vars: { id: string; dimensionCode: string }) => deleteSubDim(vars.id),
    onSuccess: (_data, vars) => invalidateSubDims(qc, vars.dimensionCode),
  })
}

export function useMoveSubDim() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (vars: { id: string; dimensionCode: string; dir: 'up' | 'down' }) =>
      moveSubDim(vars.id, vars.dir),
    onSuccess: (_data, vars) => invalidateSubDims(qc, vars.dimensionCode),
  })
}

/** Baca ringan untuk modul penilaian: hanya dimensi & sub dimensi aktif. */
export function useActiveProfileDimensions() {
  return useQuery({
    queryKey: ['profile-dimensions', 'active'],
    queryFn: async () => pickActiveDimensions(await fetchProfileDimensions()),
    staleTime: 5 * 60_000,
  })
}

export function useCocurricularScores(
  classId: string | undefined,
  academicYearId: string | undefined,
  semester: 'Odd' | 'Even',
  enabled = true,
) {
  return useQuery({
    queryKey: ['cocurricular-scores', classId, academicYearId, semester],
    queryFn: () => fetchCocurricularScores(classId!, academicYearId!, semester),
    enabled: Boolean(classId && academicYearId) && enabled,
  })
}

export function useSaveCocurricularScores() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (rows: CocurricularScoreInput[]) => saveCocurricularScores(rows),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['cocurricular-scores'] })
      void qc.invalidateQueries({ queryKey: ['cocurricular-stats'] })
    },
  })
}

export function useCocurricularMeetingScores(
  classId: string | undefined,
  academicYearId: string | undefined,
  semester: 'Odd' | 'Even',
  meetingDate: string,
  enabled = true,
) {
  return useQuery({
    queryKey: ['cocurricular-meeting-scores', classId, academicYearId, semester, meetingDate],
    queryFn: () =>
      fetchCocurricularMeetingScores(classId!, academicYearId!, semester, meetingDate),
    enabled: Boolean(classId && academicYearId && meetingDate) && enabled,
  })
}

export function useSaveCocurricularMeetingScores() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (rows: CocurricularMeetingInput[]) => saveCocurricularMeetingScores(rows),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['cocurricular-meeting-scores'] })
      void qc.invalidateQueries({ queryKey: ['cocurricular-stats'] })
    },
  })
}

// ─── Rekap pertemuan ───────────────────────────────────────────────────────

export interface MeetingDateSummary {
  date: string
  count: number
}

export function useCocurricularMeetingDates(
  classId: string | undefined,
  academicYearId: string | undefined,
  semester: 'Odd' | 'Even',
  enabled = true,
) {
  return useQuery({
    queryKey: ['cocurricular-meeting-scores', 'dates', classId, academicYearId, semester],
    queryFn: async () => {
      const rows = await fetchClassCocurricularMeetings(classId!, academicYearId!, semester)
      const counts = new Map<string, number>()
      for (const row of rows) {
        if (!row.meeting_date) continue
        counts.set(row.meeting_date, (counts.get(row.meeting_date) ?? 0) + 1)
      }
      return [...counts.entries()]
        .map(([date, count]) => ({ date, count }))
        .sort((a, b) => b.date.localeCompare(a.date))
    },
    enabled: Boolean(classId && academicYearId) && enabled,
  })
}

// ─── Jurnal kegiatan ───────────────────────────────────────────────────────

export function useCocurricularActivities(
  academicYearId: string | undefined,
  semester: 'Odd' | 'Even',
) {
  return useQuery({
    queryKey: ['cocurricular-activities', academicYearId, semester],
    queryFn: () => fetchCocurricularActivities(academicYearId!, semester),
    enabled: Boolean(academicYearId),
  })
}

export function useAllSubDims() {
  return useQuery({
    queryKey: ['cocurricular-sub-dims', 'all'],
    queryFn: fetchAllSubDims,
  })
}

function invalidateActivities(qc: ReturnType<typeof useQueryClient>) {
  void qc.invalidateQueries({ queryKey: ['cocurricular-activities'] })
}

export function useCreateActivity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: ActivityInput) => createCocurricularActivity(values),
    onSuccess: () => invalidateActivities(qc),
  })
}

export function useUpdateActivity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (vars: { id: string; values: ActivityInput }) =>
      updateCocurricularActivity(vars.id, vars.values),
    onSuccess: () => invalidateActivities(qc),
  })
}

export function useDeleteActivity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteCocurricularActivity(id),
    onSuccess: () => invalidateActivities(qc),
  })
}
