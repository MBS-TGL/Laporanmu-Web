import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logAudit } from '../../shared/utils/auditLogger'
import {
  archiveAdmission,
  convertAdmission,
  fetchAdmissions,
  fetchAdmissionTests,
  publishAdmissionAnnouncement,
  restoreAdmission,
  saveAdmissionTest,
  updateAdmissionBatch,
  updateAdmissionNotes,
  updateAdmissionRecheck,
  updateAdmissionStage,
  type RecheckPatch,
} from './api'
import type {
  AdmissionFilters,
  AdmissionStage,
  AdmissionTestUpsert,
  ConversionInput,
} from './types'

export function useAdmissions(filters: AdmissionFilters) {
  return useQuery({
    queryKey: ['admissions', filters],
    queryFn: () => fetchAdmissions(filters),
    placeholderData: (prev) => prev,
  })
}

export function useAdmissionTests() {
  return useQuery({
    queryKey: ['admissions', 'tests'],
    queryFn: fetchAdmissionTests,
    staleTime: 60_000,
  })
}

function useAdmissionInvalidate() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: ['admissions'] })
    void qc.invalidateQueries({ queryKey: ['students', 'list'] })
    void qc.invalidateQueries({ queryKey: ['student-stats'] })
    void qc.invalidateQueries({ queryKey: ['admin', 'table-stats'] })
    void qc.invalidateQueries({ queryKey: ['dashboard'] })
  }
}

export function useUpdateAdmissionStage() {
  const invalidate = useAdmissionInvalidate()
  return useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: AdmissionStage }) =>
      updateAdmissionStage(id, stage),
    onSuccess: (_data, vars) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'admissions',
        recordId: vars.id,
        newData: { stage: vars.stage },
      })
      invalidate()
    },
  })
}

export function useUpdateAdmissionNotes() {
  const invalidate = useAdmissionInvalidate()
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string }) =>
      updateAdmissionNotes(id, notes),
    onSuccess: (_data, vars) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'admissions',
        recordId: vars.id,
        newData: { notes_updated: true },
      })
      invalidate()
    },
  })
}

export function useUpdateAdmissionBatch() {
  const invalidate = useAdmissionInvalidate()
  return useMutation({
    mutationFn: ({ id, batch }: { id: string; batch: string }) =>
      updateAdmissionBatch(id, batch),
    onSuccess: (_data, vars) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'admissions',
        recordId: vars.id,
        newData: { batch: vars.batch.trim() || null },
      })
      invalidate()
    },
  })
}

export function useUpdateAdmissionRecheck() {
  const invalidate = useAdmissionInvalidate()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: RecheckPatch }) =>
      updateAdmissionRecheck(id, patch),
    onSuccess: (_data, vars) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'admissions',
        recordId: vars.id,
        newData: {
          recheck_docs: vars.patch.recheck_docs,
          recheck_fee_paid: vars.patch.recheck_fee_paid,
          recheck_completed: Boolean(vars.patch.recheck_completed_at),
        },
      })
      invalidate()
    },
  })
}

export function useArchiveAdmission() {
  const invalidate = useAdmissionInvalidate()
  return useMutation({
    mutationFn: (id: string) => archiveAdmission(id),
    onSuccess: (_data, id) => {
      void logAudit({
        action: 'DELETE',
        source: 'OPERATIONAL',
        tableName: 'admissions',
        recordId: id,
        newData: { soft_deleted: true },
      })
      invalidate()
    },
  })
}

export function useRestoreAdmission() {
  const invalidate = useAdmissionInvalidate()
  return useMutation({
    mutationFn: (id: string) => restoreAdmission(id),
    onSuccess: (_data, id) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'admissions',
        recordId: id,
        newData: { restored: true },
      })
      invalidate()
    },
  })
}

export function useConvertAdmission() {
  const invalidate = useAdmissionInvalidate()
  return useMutation({
    mutationFn: (input: ConversionInput) => convertAdmission(input),
    onSuccess: (studentId, input) => {
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'students',
        recordId: studentId,
        newData: { converted_from_admission: input.admissionId, class_id: input.classId },
      })
      invalidate()
    },
  })
}

export function useSaveAdmissionTest() {
  const invalidate = useAdmissionInvalidate()
  return useMutation({
    mutationFn: (value: AdmissionTestUpsert) => saveAdmissionTest(value),
    onSuccess: (saved) => {
      void logAudit({
        action: saved.id ? 'UPDATE' : 'INSERT',
        source: 'OPERATIONAL',
        tableName: 'admission_tests',
        recordId: saved.id,
        newData: {
          admission_id: saved.admission_id,
          test_type: saved.test_type,
          status: saved.status,
          score: saved.score,
        },
      })
      invalidate()
    },
  })
}

export function usePublishAdmissionAnnouncement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ batch, body, title }: { batch: string; body: string; title?: string }) =>
      publishAdmissionAnnouncement(batch, body, title),
    onSuccess: (_data, vars) => {
      void logAudit({
        action: 'INSERT',
        source: 'OPERATIONAL',
        tableName: 'announcements',
        newData: { source: 'ppdb', batch: vars.batch || null },
      })
      void qc.invalidateQueries({ queryKey: ['announcements'] })
    },
  })
}
