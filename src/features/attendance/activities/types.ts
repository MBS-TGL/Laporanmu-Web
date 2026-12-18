export type ActivityKey =
  | 'subuh'
  | 'dzuhur'
  | 'ashar'
  | 'maghrib'
  | 'isya'
  | 'morning_duty'
  | 'evening_duty'
  | 'tahajjud'

export type ActivityStatus = 'H' | 'U' | 'A'

/** Status per kegiatan. Kegiatan yang belum diisi tidak memiliki key. */
export type StudentActivityMarks = Partial<Record<ActivityKey, ActivityStatus>>

export interface StudentDailyActivityRow {
  id: string
  student_id: string
  class_id: string
  date: string
  marks: StudentActivityMarks
}

export interface DailyActivityUpsert {
  student_id: string
  class_id: string
  date: string
  marks: StudentActivityMarks
  updated_by: string | null
}
