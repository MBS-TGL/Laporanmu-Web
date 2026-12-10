import { supabase } from '../../../lib/supabase'
import { groupDeleteTargetsByDate } from './grid'
import type { TeacherAttendance, TeacherAttendanceDeleteTarget, TeacherAttendancePayload } from './types'

export async function fetchTeacherAttendance(date: string): Promise<TeacherAttendance[]> {
  const { data, error } = await supabase
    .from('employee_attendance')
    .select('*, employees(id, name, nbm, subject, phone)')
    .eq('date', date)

  if (error) throw error
  return (data ?? []) as unknown as TeacherAttendance[]
}

/** Rekap rentang tanggal (inklusif) — untuk rekap bulanan */
export async function fetchTeacherAttendanceRange(from: string, to: string): Promise<TeacherAttendance[]> {
  const { data, error } = await supabase
    .from('employee_attendance')
    .select('*, employees(id, name, nbm, subject, phone)')
    .gte('date', from)
    .lte('date', to)
    .order('date', { ascending: true })

  if (error) throw error
  return (data ?? []) as unknown as TeacherAttendance[]
}

export async function upsertTeacherAttendance(payload: TeacherAttendancePayload[]): Promise<void> {
  if (payload.length === 0) return

  const { error } = await supabase.from('employee_attendance').upsert(
    payload.map((p) => ({
      employee_id: p.employee_id,
      date: p.date,
      status: p.status,
      note: p.note || null,
    })),
    { onConflict: 'employee_id,date' }
  )

  if (error) throw error
}

/**
 * Hapus baris absensi per pasangan guru+tanggal.
 * Supabase tidak punya `IN` tuple, jadi target dikelompokkan PER TANGGAL:
 * satu request per tanggal dengan `in` berisi guru yang memang punya target di
 * tanggal itu. Ini menghindari cross-product guru × tanggal, sekaligus
 * memangkas jumlah request dari N pasangan menjadi N tanggal.
 */
export async function deleteTeacherAttendance(items: TeacherAttendanceDeleteTarget[]): Promise<void> {
  if (items.length === 0) return

  await Promise.all(
    groupDeleteTargetsByDate(items).map(async ({ date, employeeIds }) => {
      const { error } = await supabase
        .from('employee_attendance')
        .delete()
        .eq('date', date)
        .in('employee_id', employeeIds)
      if (error) throw error
    }),
  )
}
