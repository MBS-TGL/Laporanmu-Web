import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logAudit } from '../../shared/utils/auditLogger'
import { supabase } from '../../lib/supabase'
import {
  addHalaqahMembers,
  createHalaqah,
  createTahfidz,
  deleteTahfidz,
  fetchAssessmentRoster,
  fetchAssessments,
  fetchHalaqah,
  fetchHalaqahAttendance,
  fetchHalaqahMembers,
  fetchTahfidz,
  fetchTahfidzByStudent,
  fetchTahfidzForBook,
  fetchTahfidzInsights,
  fetchTahfidzStats,
  finalizeAssessment,
  removeHalaqahMember,
  saveAssessment,
  saveHalaqahAttendance,
  saveTahfidzVerification,
  setAssessmentFinalization,
  softDeleteHalaqah,
  unfinalizeAssessment,
  updateHalaqah,
  updateHalaqahMemberRole,
  updateTahfidz,
} from './api'
import type {
  HalaqahAssessmentDraft,
  HalaqahAssessmentFilters,
  HalaqahAttendanceUpsert,
  HalaqahFormValues,
  HalaqahMemberRole,
  HalaqahSession,
  TahfidzFilters,
  TahfidzFormValues,
} from './types'

export function useHalaqah() {
  return useQuery({
    queryKey: ['halaqah', 'list'],
    queryFn: fetchHalaqah,
  })
}

export function useHalaqahMembers(groupId: string | undefined) {
  return useQuery({
    queryKey: ['halaqah-members', groupId],
    queryFn: () => fetchHalaqahMembers(groupId as string),
    enabled: !!groupId,
  })
}

export function useCreateHalaqah() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: HalaqahFormValues) => createHalaqah(values),
    onSuccess: (group) => {
      void logAudit({
        action: 'INSERT',
        source: 'OPERATIONAL',
        tableName: 'halaqah_groups',
        recordId: group.id,
        newData: { name: group.name },
      })
      void qc.invalidateQueries({ queryKey: ['halaqah'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useUpdateHalaqah() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: HalaqahFormValues }) =>
      updateHalaqah(id, values),
    onSuccess: (group) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'halaqah_groups',
        recordId: group.id,
      })
      void qc.invalidateQueries({ queryKey: ['halaqah'] })
    },
  })
}

export function useDeleteHalaqah() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteHalaqah(id),
    onSuccess: (_data, id) => {
      void logAudit({
        action: 'DELETE',
        source: 'OPERATIONAL',
        tableName: 'halaqah_groups',
        recordId: id,
      })
      void qc.invalidateQueries({ queryKey: ['halaqah'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useAddHalaqahMembers() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      groupId,
      studentIds,
      role,
    }: {
      groupId: string
      studentIds: string[]
      role?: HalaqahMemberRole
    }) => addHalaqahMembers(groupId, studentIds, role ?? 'student'),
    onSuccess: (_count, vars) => {
      void logAudit({
        action: 'INSERT',
        source: 'OPERATIONAL',
        tableName: 'halaqah_members',
        newData: { group_id: vars.groupId, count: vars.studentIds.length, role: vars.role ?? 'student' },
      })
      void qc.invalidateQueries({ queryKey: ['halaqah-members', vars.groupId] })
      void qc.invalidateQueries({ queryKey: ['halaqah'] })
    },
  })
}

export function useRemoveHalaqahMember() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (memberId: string) => removeHalaqahMember(memberId),
    onSuccess: (_data, memberId) => {
      void logAudit({
        action: 'DELETE',
        source: 'OPERATIONAL',
        tableName: 'halaqah_members',
        recordId: memberId,
      })
      // group_id tidak diketahui di sini — invalidate semua daftar anggota
      void qc.invalidateQueries({ queryKey: ['halaqah-members'] })
      void qc.invalidateQueries({ queryKey: ['halaqah'] })
    },
  })
}

/** Ubah peran anggota (Anggota ⇄ Mudabbir ⇄ Munaqosyah) tanpa keluar kelompok. */
export function useUpdateHalaqahMemberRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ memberId, role }: { memberId: string; role: HalaqahMemberRole }) =>
      updateHalaqahMemberRole(memberId, role),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['halaqah-members'] })
      void qc.invalidateQueries({ queryKey: ['halaqah'] })
    },
  })
}

// ─── Presensi halaqah ────────────────────────────────────────────────────────

export function useHalaqahAttendance(
  groupId: string | undefined,
  session: HalaqahSession,
  year: number,
  month: number,
) {
  return useQuery({
    queryKey: ['halaqah-attendance', groupId, session, year, month],
    queryFn: () => fetchHalaqahAttendance(groupId as string, session, year, month),
    enabled: !!groupId,
  })
}

export function useSaveHalaqahAttendance() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: HalaqahAttendanceUpsert[]) => {
      const { data: userData } = await supabase.auth.getUser()
      const updatedBy = userData.user?.id ?? null
      return saveHalaqahAttendance(payload.map((p) => ({ ...p, updated_by: updatedBy })))
    },
    onSuccess: (_data, payload) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'halaqah_attendance',
        newData: {
          group_id: payload[0]?.group_id,
          session: payload[0]?.session,
          year: payload[0]?.year,
          month: payload[0]?.month,
          members: payload.length,
        },
      })
      void qc.invalidateQueries({ queryKey: ['halaqah-attendance'] })
    },
  })
}

export { useEmployeesBrief } from '../employees/hooks';

// ─── Setoran hafalan (tahfidz) ───────────────────────────────────────────────

export function useTahfidz(filters: TahfidzFilters) {
  return useQuery({
    queryKey: ['tahfidz', filters],
    queryFn: () => fetchTahfidz(filters),
    placeholderData: keepPreviousData,
  })
}

export function useTahfidzStats(studentIds?: string[]) {
  return useQuery({
    queryKey: ['tahfidz', 'stats', studentIds ?? null],
    queryFn: () => fetchTahfidzStats(studentIds),
    staleTime: 60_000,
  })
}

export function useTahfidzInsights(
  academicYearId: string | undefined,
  studentIds?: string[],
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ['tahfidz', 'insights', academicYearId ?? null, studentIds ? studentIds.join(',') : null],
    queryFn: () => fetchTahfidzInsights(academicYearId as string, studentIds),
    enabled: !!academicYearId && (options?.enabled ?? true),
    staleTime: 60_000,
  })
}

export function useTahfidzByStudent(studentId: string | undefined, limit = 5) {
  return useQuery({
    queryKey: ['tahfidz', 'student', studentId, limit],
    queryFn: () => fetchTahfidzByStudent(studentId as string, limit),
    enabled: !!studentId,
    staleTime: 30_000,
  })
}

export function useCreateTahfidz() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: TahfidzFormValues) => createTahfidz(values),
    onSuccess: (record) => {
      void logAudit({
        action: 'INSERT',
        source: 'OPERATIONAL',
        tableName: 'tahfidz_records',
        recordId: record.id,
        newData: { student_id: record.student_id, surah: record.surah, kind: record.kind },
      })
      void qc.invalidateQueries({ queryKey: ['tahfidz'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useUpdateTahfidz() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: TahfidzFormValues }) =>
      updateTahfidz(id, values),
    onSuccess: (record) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'tahfidz_records',
        recordId: record.id,
      })
      void qc.invalidateQueries({ queryKey: ['tahfidz'] })
    },
  })
}

export function useDeleteTahfidz() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteTahfidz(id),
    onSuccess: (_data, id) => {
      void logAudit({
        action: 'DELETE',
        source: 'OPERATIONAL',
        tableName: 'tahfidz_records',
        recordId: id,
      })
      void qc.invalidateQueries({ queryKey: ['tahfidz'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

// ─── Buku Prestasi ───────────────────────────────────────────────────────────

/** Setoran satu kumpulan santri pada satu bulan — bahan Buku Prestasi. */
export function useTahfidzForBook(studentIds: string[], from: string, to: string) {
  return useQuery({
    queryKey: ['prestasi', 'book', from, studentIds.length, studentIds[0]],
    queryFn: () => fetchTahfidzForBook(studentIds, from, to),
    enabled: studentIds.length > 0,
  })
}

/** Tandai/lepas paraf setoran. */
export function useVerifyTahfidz() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ ids, verifiedBy }: { ids: string[]; verifiedBy: string | null }) =>
      saveTahfidzVerification(ids, verifiedBy),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['prestasi'] })
      void qc.invalidateQueries({ queryKey: ['tahfidz'] })
    },
  })
}

// ─── Penilaian sumatif halaqah per surat ─────────────────────────────────────

export function useAssessmentRoster(groupIds?: string[], options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['halaqah-assessments', 'roster', groupIds ?? null],
    queryFn: () => fetchAssessmentRoster(groupIds),
    staleTime: 60_000,
    enabled: options?.enabled ?? true,
  })
}

export function useAssessments(
  filters: HalaqahAssessmentFilters,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ['halaqah-assessments', 'list', filters],
    queryFn: () => fetchAssessments(filters),
    placeholderData: keepPreviousData,
    enabled: options?.enabled,
  })
}

export function useSaveAssessment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (draft: HalaqahAssessmentDraft) => saveAssessment(draft),
    onSuccess: (saved) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'halaqah_assessments',
        recordId: saved.id,
        newData: {
          student_id: saved.student_id,
          semester: saved.semester,
          items: saved.items?.length ?? 0,
        },
      })
      void qc.invalidateQueries({ queryKey: ['halaqah-assessments'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useFinalizeAssessment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, finalize }: { id: string; finalize: boolean }) =>
      finalize ? finalizeAssessment(id) : unfinalizeAssessment(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['halaqah-assessments'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

/** Dipanggil dari finalisasi rapor: ikut mengunci tabel halaqah periode itu. */
export function useSetAssessmentFinalization() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: {
      studentIds: string[]
      semester: 1 | 2
      academicYearId: string
      finalize: boolean
    }) => setAssessmentFinalization(args),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['halaqah-assessments'] })
    },
  })
}
