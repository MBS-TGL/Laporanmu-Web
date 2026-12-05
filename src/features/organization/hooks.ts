import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logAudit } from '../../shared/utils/auditLogger'
import { useAcademicYearOptions } from '../../shared/hooks/useActiveYear'
import {
  createAssignment,
  createPosition,
  deleteAssignment,
  deletePosition,
  listAssignments,
  listPositions,
  resolveSigner,
  updateAssignment,
  updatePosition,
} from './api'
import type { AssignmentFormValues, PositionFormValues } from './types'

export function usePositions() {
  return useQuery({
    queryKey: ['staff-positions'],
    queryFn: listPositions,
    staleTime: 5 * 60 * 1000,
  })
}

export function useCreatePosition() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: PositionFormValues) => createPosition(values),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: ['staff-positions'] })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'staff_positions',
        recordId: created.id,
        newData: created,
      })
    },
  })
}

export function useUpdatePosition() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: PositionFormValues }) =>
      updatePosition(id, values),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['staff-positions'] })
      void qc.invalidateQueries({ queryKey: ['position-assignments'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'staff_positions',
        recordId: updated.id,
        newData: updated,
      })
    },
  })
}

export function useDeletePosition() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deletePosition(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['staff-positions'] })
      void qc.invalidateQueries({ queryKey: ['position-assignments'] })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'staff_positions',
        recordId: id,
      })
    },
  })
}

export function useAssignments(academicYearId?: string) {
  return useQuery({
    queryKey: ['position-assignments', academicYearId ?? 'all'],
    queryFn: () => listAssignments(academicYearId),
  })
}

export function useCreateAssignment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: AssignmentFormValues) => createAssignment(values),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: ['position-assignments'] })
      void qc.invalidateQueries({ queryKey: ['signer'] })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'position_assignments',
        recordId: created.id,
        newData: created,
      })
    },
  })
}

export function useUpdateAssignment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: AssignmentFormValues }) =>
      updateAssignment(id, values),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['position-assignments'] })
      void qc.invalidateQueries({ queryKey: ['signer'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'position_assignments',
        recordId: updated.id,
        newData: updated,
      })
    },
  })
}

export function useDeleteAssignment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteAssignment(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['position-assignments'] })
      void qc.invalidateQueries({ queryKey: ['signer'] })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'position_assignments',
        recordId: id,
      })
    },
  })
}

/**
 * Pemegang jabatan penanda tangan pada tahun ajaran aktif.
 * Dipakai Pengaturan Rapor untuk mengisi blok tanda tangan dari struktur
 * organisasi, bukan dari teks yang diketik manual.
 *
 * `found: false` adalah jawaban sah (jabatan belum ditetapkan), jadi query
 * tidak di-retry. Bahkan saat API gagal, UI tetap menampilkan keadaan kosong
 * alih-alih nama lama yang bisa menyesatkan.
 */
export function useActiveSigners() {
  const yearsQuery = useAcademicYearOptions()
  const activeYear = (yearsQuery.data ?? []).find((y) => y.is_active) ?? yearsQuery.data?.[0]

  return useQuery({
    queryKey: ['signer', 'active-set', activeYear?.id ?? null],
    enabled: Boolean(activeYear?.id),
    staleTime: 5 * 60 * 1000,
    retry: false,
    queryFn: async () => {
      const [kepala, pengasuh] = await Promise.all([
        resolveSigner('kepala_sekolah', activeYear!.id),
        resolveSigner('pengasuh', activeYear!.id),
      ])
      return { tahun: activeYear!.name, kepala, pengasuh }
    },
  })
}
