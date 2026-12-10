import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { logAudit } from '../../shared/utils/auditLogger'

export type ReservationStatus = 'waiting' | 'ready' | 'fulfilled' | 'cancelled'

export const RESERVATION_STATUS_LABEL: Record<ReservationStatus, string> = {
  waiting: 'Menunggu',
  ready: 'Siap Diambil',
  fulfilled: 'Sudah Dipinjam',
  cancelled: 'Dibatalkan',
}

export interface Reservation {
  id: string
  book_id: string
  student_id: string
  reserved_at: string
  expires_at: string | null
  status: ReservationStatus
  note: string | null
  books?: { title: string } | null
  student?: { name: string; classes?: { name: string } | null } | null
}

export interface ReservationFormValues {
  book_id: string
  student_id: string
  expires_at?: string
  note?: string
}

const KEY = ['library', 'reservations']

export async function fetchReservations(): Promise<Reservation[]> {
  const { data, error } = await supabase
    .from('book_reservations')
    .select(
      'id, book_id, student_id, reserved_at, expires_at, status, note, books(title), student:students(name, classes!students_class_id_fkey(name))',
    )
    .is('deleted_at', null)
    .order('reserved_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as Reservation[]
}

export async function fetchBookOptions(): Promise<{ id: string; title: string }[]> {
  const { data, error } = await supabase
    .from('books')
    .select('id, title')
    .is('deleted_at', null)
    .order('title')
    .limit(1000)
  if (error) throw error
  return (data ?? []) as { id: string; title: string }[]
}

export function useReservations() {
  return useQuery({ queryKey: KEY, queryFn: fetchReservations })
}

export function useBookOptions() {
  return useQuery({ queryKey: ['library', 'book-options'], queryFn: fetchBookOptions })
}

export function useCreateReservation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (values: ReservationFormValues) => {
      const { error } = await supabase.from('book_reservations').insert({
        book_id: values.book_id,
        student_id: values.student_id,
        expires_at: values.expires_at || null,
        note: values.note?.trim() || null,
      })
      if (error) throw error
    },
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: KEY })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'book_reservations',
        recordId: values.book_id,
      })
    },
  })
}

export function useSetReservationStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; status: ReservationStatus }) => {
      const { error } = await supabase
        .from('book_reservations')
        .update({ status: input.status })
        .eq('id', input.id)
      if (error) throw error
    },
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: KEY })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'book_reservations',
        recordId: input.id,
        newData: { status: input.status },
      })
    },
  })
}
