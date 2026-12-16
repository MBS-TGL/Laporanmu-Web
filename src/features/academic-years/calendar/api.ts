import { supabase } from '../../../lib/supabase'
import type { CalendarEvent, CalendarEventFormValues } from './types'

export async function fetchCalendarEvents(academicYearId?: string): Promise<CalendarEvent[]> {
  let query = supabase
    .from('academic_calendar_events')
    .select('*')
    .is('deleted_at', null)
    .order('start_date', { ascending: true })

  if (academicYearId) query = query.eq('academic_year_id', academicYearId)

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as CalendarEvent[]
}

export async function createCalendarEvent(values: CalendarEventFormValues): Promise<CalendarEvent> {
  const { data, error } = await supabase
    .from('academic_calendar_events')
    .insert({
      title: values.title,
      category: values.category,
      target_level: values.target_level,
      start_date: values.start_date,
      end_date: values.end_date,
      start_time: values.start_time || null,
      end_time: values.end_time || null,
      location: values.location?.trim() || null,
      description: values.description?.trim() || null,
      color: values.color || null,
      impact: values.impact,
    })
    .select()
    .single()

  if (error) throw error
  return data as CalendarEvent
}

export async function updateCalendarEvent(id: string, values: CalendarEventFormValues): Promise<CalendarEvent> {
  const { data, error } = await supabase
    .from('academic_calendar_events')
    .update({
      title: values.title,
      category: values.category,
      target_level: values.target_level,
      start_date: values.start_date,
      end_date: values.end_date,
      start_time: values.start_time || null,
      end_time: values.end_time || null,
      location: values.location?.trim() || null,
      description: values.description?.trim() || null,
      color: values.color || null,
      impact: values.impact,
    })
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data as CalendarEvent
}

export async function softDeleteCalendarEvent(id: string): Promise<void> {
  const { error } = await supabase
    .from('academic_calendar_events')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)

  if (error) throw error
}
