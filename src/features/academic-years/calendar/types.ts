export type CalendarEventCategory = 'akademik' | 'pondok' | 'ujian' | 'libur' | 'umum'
export type CalendarEventTarget = 'ALL' | 'SMP' | 'SMA'
export type CalendarEventImpact =
  | 'normal'
  | 'non_regular'
  | 'holiday'
  | 'exam_mode'
  | 'grade_deadline'

export interface CalendarEvent {
  id: string
  title: string
  category: CalendarEventCategory
  target_level: CalendarEventTarget
  start_date: string
  end_date: string
  start_time: string | null
  end_time: string | null
  location: string | null
  description: string | null
  color: string | null
  impact: CalendarEventImpact | null
  academic_year_id: string | null
  created_by: string | null
  deleted_at: string | null
  created_at?: string
  updated_at?: string
}

export interface CalendarEventFormValues {
  title: string
  category: CalendarEventCategory
  target_level: CalendarEventTarget
  start_date: string
  end_date: string
  start_time?: string | null
  end_time?: string | null
  location?: string | null
  description?: string | null
  color?: string | null
  impact: CalendarEventImpact
}
