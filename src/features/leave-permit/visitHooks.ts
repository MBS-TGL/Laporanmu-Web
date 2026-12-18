import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { logAudit } from '../../shared/utils/auditLogger'
import {
  cancelPickup,
  createPickup,
  createVisit,
  deletePickup,
  deleteVisit,
  fetchPickups,
  fetchVisits,
  returnPickup,
  updateVisitStatus,
  validatePickup,
} from './visitApi'
import type { PickupFormValues, VisitFormValues, VisitStatus } from './types'

function useVisitInvalidate() {
  const qc = useQueryClient()
  return (key: 'visits' | 'pickups') => {
    void qc.invalidateQueries({ queryKey: ['leave-permits', key] })
    void qc.invalidateQueries({ queryKey: ['dashboard'] })
  }
}

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser()
  return data.user?.id ?? null
}

export function useVisits() {
  return useQuery({
    queryKey: ['leave-permits', 'visits'],
    queryFn: fetchVisits,
    staleTime: 30_000,
  })
}

export function usePickups() {
  return useQuery({
    queryKey: ['leave-permits', 'pickups'],
    queryFn: fetchPickups,
    staleTime: 30_000,
  })
}

export function useCreateVisit() {
  const invalidate = useVisitInvalidate()
  return useMutation({
    mutationFn: (values: VisitFormValues) => createVisit(values),
    onSuccess: (_data, values) => {
      void logAudit({
        action: 'INSERT',
        source: 'OPERATIONAL',
        tableName: 'visits',
        newData: { student_id: values.student_id, visitor: values.visitor_name.trim() },
      })
      invalidate('visits')
    },
  })
}

export function useUpdateVisitStatus() {
  const invalidate = useVisitInvalidate()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: VisitStatus }) =>
      updateVisitStatus(id, status, await currentUserId()),
    onSuccess: (_data, vars) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'visits',
        recordId: vars.id,
        newData: { status: vars.status },
      })
      invalidate('visits')
    },
  })
}

export function useDeleteVisit() {
  const invalidate = useVisitInvalidate()
  return useMutation({
    mutationFn: (id: string) => deleteVisit(id),
    onSuccess: (_data, id) => {
      void logAudit({
        action: 'DELETE',
        source: 'OPERATIONAL',
        tableName: 'visits',
        recordId: id,
      })
      invalidate('visits')
    },
  })
}

export function useCreatePickup() {
  const invalidate = useVisitInvalidate()
  return useMutation({
    mutationFn: (values: PickupFormValues) => createPickup(values),
    onSuccess: (_data, values) => {
      void logAudit({
        action: 'INSERT',
        source: 'OPERATIONAL',
        tableName: 'pickups',
        newData: {
          student_id: values.student_id,
          picker: values.picker_name.trim(),
          leave_permit_id: values.leave_permit_id || null,
        },
      })
      invalidate('pickups')
    },
  })
}

export function useValidatePickup() {
  const invalidate = useVisitInvalidate()
  return useMutation({
    mutationFn: async (id: string) => validatePickup(id, await currentUserId()),
    onSuccess: (_data, id) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'pickups',
        recordId: id,
        newData: { status: 'validated' },
      })
      invalidate('pickups')
    },
  })
}

export function useReturnPickup() {
  const invalidate = useVisitInvalidate()
  return useMutation({
    mutationFn: (id: string) => returnPickup(id),
    onSuccess: (_data, id) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'pickups',
        recordId: id,
        newData: { status: 'returned' },
      })
      invalidate('pickups')
    },
  })
}

export function useCancelPickup() {
  const invalidate = useVisitInvalidate()
  return useMutation({
    mutationFn: (id: string) => cancelPickup(id),
    onSuccess: (_data, id) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'pickups',
        recordId: id,
        newData: { status: 'cancelled' },
      })
      invalidate('pickups')
    },
  })
}

export function useDeletePickup() {
  const invalidate = useVisitInvalidate()
  return useMutation({
    mutationFn: (id: string) => deletePickup(id),
    onSuccess: (_data, id) => {
      void logAudit({
        action: 'DELETE',
        source: 'OPERATIONAL',
        tableName: 'pickups',
        recordId: id,
      })
      invalidate('pickups')
    },
  })
}
