import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logAudit } from '../../shared/utils/auditLogger'
import {
  addHelpdeskComment,
  assignHelpdeskTicket,
  createHelpdeskTicket,
  fetchHelpdeskComments,
  fetchHelpdeskTickets,
  fetchStaffOptions,
  setHelpdeskStatus,
  softDeleteHelpdeskComment,
  softDeleteHelpdeskTicket,
} from './api'
import type { HelpdeskFormValues, HelpdeskStatus } from './types'

const KEY = ['helpdesk', 'tickets']

export function useHelpdeskTickets() {
  return useQuery({ queryKey: KEY, queryFn: fetchHelpdeskTickets })
}

export function useCreateHelpdeskTicket() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: HelpdeskFormValues) => createHelpdeskTicket(values),
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: KEY })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'helpdesk_tickets',
        recordId: values.title,
        newData: { category: values.category },
      })
    },
  })
}

export function useSetHelpdeskStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; status: HelpdeskStatus; note?: string | null }) =>
      setHelpdeskStatus(input.id, input.status, input.note),
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: KEY })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'helpdesk_tickets',
        recordId: input.id,
        newData: { status: input.status },
      })
    },
  })
}

export function useDeleteHelpdeskTicket() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteHelpdeskTicket(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: KEY })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'helpdesk_tickets',
        recordId: id,
      })
    },
  })
}

// ─────────────────────────────────────────────────────────────
// Penugasan & komentar (0140)
// ─────────────────────────────────────────────────────────────
const STAFF_KEY = ['helpdesk', 'staff']

export function useStaffOptions() {
  return useQuery({ queryKey: STAFF_KEY, queryFn: fetchStaffOptions, staleTime: 1000 * 60 * 5 })
}

export function useAssignHelpdeskTicket() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; profileId: string | null }) =>
      assignHelpdeskTicket(input.id, input.profileId),
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: KEY })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'helpdesk_tickets',
        recordId: input.id,
        newData: { assigned_to: input.profileId },
      })
    },
  })
}

export function useHelpdeskComments(ticketId: string | null) {
  return useQuery({
    queryKey: ['helpdesk', 'comments', ticketId],
    queryFn: () => fetchHelpdeskComments(ticketId as string),
    enabled: !!ticketId,
  })
}

export function useAddHelpdeskComment(ticketId: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: string) => addHelpdeskComment(ticketId as string, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['helpdesk', 'comments', ticketId] })
      void qc.invalidateQueries({ queryKey: KEY })
    },
  })
}

export function useDeleteHelpdeskComment(ticketId: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteHelpdeskComment(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['helpdesk', 'comments', ticketId] })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'helpdesk_comments',
        recordId: id,
      })
    },
  })
}
