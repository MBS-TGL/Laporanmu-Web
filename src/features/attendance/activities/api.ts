import { supabase } from '../../../lib/supabase'
import { normalizeActivityMarks } from './marks'
import type { DailyActivityUpsert, StudentDailyActivityRow } from './types'

interface RawActivityRow {
  id: string
  student_id: string
  class_id: string
  date: string
  marks: unknown
}

function friendlyError(error: { code?: string; message?: string }): Error {
  if (error.code === '42P01' || error.code === 'PGRST205') {
    return new Error(
      'Tabel absensi kegiatan harian belum tersedia. Jalankan migrasi 0172_student_daily_activities.sql.',
    )
  }
  return new Error(error.message || 'Gagal mengakses absensi kegiatan harian')
}

export async function fetchDailyActivities(
  classId: string,
  date: string,
): Promise<StudentDailyActivityRow[]> {
  const { data, error } = await supabase
    .from('student_daily_activities')
    .select('id, student_id, class_id, date, marks')
    .eq('class_id', classId)
    .eq('date', date)
    .is('deleted_at', null)

  if (error) throw friendlyError(error)
  return ((data ?? []) as RawActivityRow[]).map((row) => ({
    id: row.id,
    student_id: row.student_id,
    class_id: row.class_id,
    date: row.date,
    marks: normalizeActivityMarks(row.marks),
  }))
}

export async function upsertDailyActivities(payload: DailyActivityUpsert[]): Promise<void> {
  if (payload.length === 0) return
  const { error } = await supabase
    .from('student_daily_activities')
    .upsert(payload, { onConflict: 'student_id,date' })
  if (error) throw friendlyError(error)
}
