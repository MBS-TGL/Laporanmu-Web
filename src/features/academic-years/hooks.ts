import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logAudit } from '../../shared/utils/auditLogger'
import {
  createAcademicYear,
  createDefaultTimeSlots,
  createTimeSlot,
  fetchAcademicYearUsage,
  fetchAcademicYearUsageRecords,
  fetchAcademicYears,
  fetchTimeSlots,
  importAcademicYears,
  lockAcademicYear,
  lockAcademicYears,
  setActiveAcademicYear,
  softDeleteAcademicYear,
  softDeleteAcademicYears,
  softDeleteTimeSlot,
  softDeleteTimeSlots,
  unlockAcademicYear,
  unlockAcademicYears,
  updateAcademicYear,
  updateTimeSlot,
} from './api'
import type {
  AcademicYearFilters,
  SlotFormValues,
  YearFormValues,
} from './types'

export function useAcademicYears(filters: AcademicYearFilters) {
  return useQuery({
    queryKey: ['academic-years', filters],
    queryFn: () => fetchAcademicYears(filters),
  })
}

export function useCreateAcademicYear() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: YearFormValues) => createAcademicYear(values),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: ['academic-years'] })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'academic_years',
        recordId: created.id,
        newData: created,
      })
    },
  })
}

export function useUpdateAcademicYear() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: YearFormValues }) =>
      updateAcademicYear(id, values),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['academic-years'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'academic_years',
        recordId: updated.id,
        newData: updated,
      })
    },
  })
}

export function useDeleteAcademicYear() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteAcademicYear(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['academic-years'] })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'academic_years',
        recordId: id,
      })
    },
  })
}

export function useSetActiveAcademicYear() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => setActiveAcademicYear(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['academic-years'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'academic_years',
        recordId: id,
        newData: { is_active: true },
      })
    },
  })
}

export function useImportAcademicYears() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: importAcademicYears,
    onSuccess: (count) => {
      void qc.invalidateQueries({ queryKey: ['academic-years'] })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'academic_years',
        recordId: null,
        newData: { bulk_import: true, count },
      })
    },
  })
}

export function useBulkDeleteAcademicYears() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: softDeleteAcademicYears,
    onSuccess: (_void, ids) => {
      void qc.invalidateQueries({ queryKey: ['academic-years'] })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'academic_years',
        recordId: null,
        newData: { bulk_ids: ids.length },
      })
    },
  })
}

export function useBulkLockAcademicYears() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: lockAcademicYears,
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: ['academic-years'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'academic_years',
        recordId: null,
        newData: { bulk_lock: result.done, failed: result.failures.length },
      })
    },
  })
}

export function useBulkUnlockAcademicYears() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: unlockAcademicYears,
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: ['academic-years'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'academic_years',
        recordId: null,
        newData: { bulk_unlock: result.done, failed: result.failures.length },
      })
    },
  })
}

export function useAcademicYearUsage(yearId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['academic-years', 'usage', yearId],
    queryFn: () => fetchAcademicYearUsage(yearId as string),
    enabled: enabled && Boolean(yearId),
    staleTime: 15_000,
  })
}

export function useAcademicYearUsageRecords(
  yearId: string | undefined,
  table: string | undefined,
  page: number,
  enabled = true,
) {
  return useQuery({
    queryKey: ['academic-years', 'usage-records', yearId, table, page],
    queryFn: () => fetchAcademicYearUsageRecords(yearId as string, table as string, page),
    enabled: enabled && Boolean(yearId) && Boolean(table),
    staleTime: 15_000,
  })
}

export function useLockAcademicYear() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => lockAcademicYear(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['academic-years'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'academic_years',
        recordId: id,
        newData: { is_locked: true },
      })
    },
  })
}

export function useUnlockAcademicYear() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => unlockAcademicYear(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['academic-years'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'academic_years',
        recordId: id,
        newData: { is_locked: false },
      })
    },
  })
}

// ─── Slot Jam (time_slots) ──────────────────────────────────────────────────
export function useTimeSlots(academicYearId: string | undefined) {
  return useQuery({
    queryKey: ['time-slots', academicYearId],
    queryFn: () => fetchTimeSlots(academicYearId as string),
    enabled: Boolean(academicYearId),
  })
}

export function useCreateTimeSlot(academicYearId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: SlotFormValues) => createTimeSlot(academicYearId, values),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: ['time-slots'] })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'time_slots',
        recordId: created.id,
        newData: created,
      })
    },
  })
}

export function useUpdateTimeSlot() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: SlotFormValues }) =>
      updateTimeSlot(id, values),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['time-slots'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'time_slots',
        recordId: updated.id,
        newData: updated,
      })
    },
  })
}

export function useDeleteTimeSlot() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteTimeSlot(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['time-slots'] })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'time_slots',
        recordId: id,
      })
    },
  })
}

export function useBulkDeleteTimeSlots() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: softDeleteTimeSlots,
    onSuccess: (_void, ids) => {
      void qc.invalidateQueries({ queryKey: ['time-slots'] })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'time_slots',
        recordId: null,
        newData: { bulk_ids: ids.length },
      })
    },
  })
}

export function useCreateDefaultTimeSlots(academicYearId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => createDefaultTimeSlots(academicYearId),
    onSuccess: (count) => {
      void qc.invalidateQueries({ queryKey: ['time-slots'] })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'time_slots',
        newData: { preset: count },
      })
    },
  })
}

