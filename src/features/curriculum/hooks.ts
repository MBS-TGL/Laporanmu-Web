import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logAudit } from '../../shared/utils/auditLogger'
import {
  createCurriculumDoc,
  createLmsMaterial,
  createSupervision,
  fetchCurriculumDocs,
  fetchLmsMaterials,
  fetchLmsSubmissions,
  fetchSupervisions,
  gradeLmsSubmission,
  softDeleteCurriculumDoc,
  softDeleteLmsMaterial,
  softDeleteSupervision,
  updateCurriculumDoc,
  updateSupervision,
} from './api'
import type {
  CurriculumDocFormValues,
  LmsMaterialFormValues,
  SupervisionFormValues,
} from './types'

const DOC_KEY = ['curriculum', 'docs']
const SUPERVISION_KEY = ['curriculum', 'supervisions']

export function useCurriculumDocs() {
  return useQuery({ queryKey: DOC_KEY, queryFn: fetchCurriculumDocs })
}

export function useCreateCurriculumDoc() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: CurriculumDocFormValues) => createCurriculumDoc(values),
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: DOC_KEY })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'curriculum_docs',
        recordId: values.title,
        newData: { kind: values.kind },
      })
    },
  })
}

export function useUpdateCurriculumDoc() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; values: CurriculumDocFormValues }) =>
      updateCurriculumDoc(input.id, input.values),
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: DOC_KEY })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'curriculum_docs',
        recordId: input.id,
      })
    },
  })
}

export function useDeleteCurriculumDoc() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteCurriculumDoc(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: DOC_KEY })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'curriculum_docs',
        recordId: id,
      })
    },
  })
}

export function useSupervisions() {
  return useQuery({ queryKey: SUPERVISION_KEY, queryFn: fetchSupervisions })
}

export function useCreateSupervision() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: SupervisionFormValues) => createSupervision(values),
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: SUPERVISION_KEY })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'supervisions',
        recordId: values.employee_id,
        newData: { scheduled_at: values.scheduled_at },
      })
    },
  })
}

export function useUpdateSupervision() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; values: SupervisionFormValues }) =>
      updateSupervision(input.id, input.values),
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: SUPERVISION_KEY })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'supervisions',
        recordId: input.id,
      })
    },
  })
}

export function useDeleteSupervision() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteSupervision(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: SUPERVISION_KEY })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'supervisions',
        recordId: id,
      })
    },
  })
}

// ─── LMS: materi & tugas (0132) ────────────────────────────────────────────
const LMS_KEY = ['curriculum', 'materials']

export function useLmsMaterials() {
  return useQuery({ queryKey: LMS_KEY, queryFn: fetchLmsMaterials })
}

export function useCreateLmsMaterial() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: LmsMaterialFormValues) => createLmsMaterial(values),
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: LMS_KEY })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'lms_materials',
        recordId: values.title,
        newData: { kind: values.kind },
      })
    },
  })
}

export function useDeleteLmsMaterial() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteLmsMaterial(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: LMS_KEY })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'lms_materials',
        recordId: id,
      })
    },
  })
}

// ─── LMS: pengumpulan tugas (0138) ─────────────────────────────────────────
const SUBMISSION_KEY = ['curriculum', 'submissions']

export function useLmsSubmissions() {
  return useQuery({ queryKey: SUBMISSION_KEY, queryFn: fetchLmsSubmissions })
}

export function useGradeLmsSubmission() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; score: number }) => gradeLmsSubmission(input.id, input.score),
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: SUBMISSION_KEY })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'lms_submissions',
        recordId: input.id,
        newData: { score: input.score },
      })
    },
  })
}
