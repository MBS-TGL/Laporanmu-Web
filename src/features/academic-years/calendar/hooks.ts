import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logAudit } from '../../../shared/utils/auditLogger'
import {
  createCalendarEvent,
  fetchCalendarEvents,
  softDeleteCalendarEvent,
  updateCalendarEvent,
} from './api'
import type { CalendarEventFormValues } from './types'

export function useCalendarEvents(academicYearId?: string, enabled = true) {
  return useQuery({
    queryKey: ['academic-calendar-events', academicYearId ?? 'all'],
    queryFn: () => fetchCalendarEvents(academicYearId),
    enabled: enabled && Boolean(academicYearId),
  })
}

export function useCreateCalendarEvent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: CalendarEventFormValues) => createCalendarEvent(values),
    onSuccess: (event) => {
      void logAudit({
        action: 'INSERT',
        source: 'OPERATIONAL',
        tableName: 'academic_calendar_events',
        recordId: event.id,
        newData: { title: event.title, category: event.category, impact: event.impact },
      })
      void qc.invalidateQueries({ queryKey: ['academic-calendar-events'] })
      void qc.invalidateQueries({ queryKey: ['academic-years', 'usage'] })
    },
  })
}

export function useUpdateCalendarEvent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: CalendarEventFormValues }) =>
      updateCalendarEvent(id, values),
    onSuccess: (event) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'academic_calendar_events',
        recordId: event.id,
        newData: { title: event.title, impact: event.impact },
      })
      void qc.invalidateQueries({ queryKey: ['academic-calendar-events'] })
      void qc.invalidateQueries({ queryKey: ['academic-years', 'usage'] })
    },
  })
}

export function useDeleteCalendarEvent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteCalendarEvent(id),
    onSuccess: (_data, id) => {
      void logAudit({
        action: 'DELETE',
        source: 'OPERATIONAL',
        tableName: 'academic_calendar_events',
        recordId: id,
      })
      void qc.invalidateQueries({ queryKey: ['academic-calendar-events'] })
      void qc.invalidateQueries({ queryKey: ['academic-years', 'usage'] })
    },
  })
}
