import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { logAudit } from '../../shared/utils/auditLogger'

export type ExamType = 'pts' | 'pas' | 'sumatif' | 'lainnya'

export const EXAM_TYPE_LABEL: Record<ExamType, string> = {
  pts: 'PTS',
  pas: 'PAS',
  sumatif: 'Sumatif',
  lainnya: 'Lainnya',
}

export interface ExamSchedule {
  id: string
  title: string
  exam_type: ExamType
  class_id: string | null
  subject_id: string | null
  exam_date: string
  start_time: string
  end_time: string
  room: string | null
  supervisor_id: string | null
  exam_id: string | null
  note: string | null
  classes?: { name: string } | null
  subjects?: { name: string } | null
  supervisor?: { name: string } | null
  exam?: { title: string } | null
}

export interface ExamScheduleFormValues {
  title: string
  exam_type: ExamType
  class_id?: string
  subject_id?: string
  exam_date: string
  start_time: string
  end_time: string
  room?: string
  supervisor_id?: string
  exam_id?: string
  note?: string
}

const KEY = ['cbt', 'exam-schedules']

const SELECT =
  'id, title, exam_type, class_id, subject_id, exam_date, start_time, end_time, room, supervisor_id, exam_id, note, classes(name), subjects(name), supervisor:employees(name), exam:cbt_exams(title)'

export async function fetchExamSchedules(): Promise<ExamSchedule[]> {
  const { data, error } = await supabase
    .from('exam_schedules')
    .select(SELECT)
    .is('deleted_at', null)
    .order('exam_date', { ascending: true })
    .order('start_time', { ascending: true })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as ExamSchedule[]
}

export function useExamSchedules() {
  return useQuery({ queryKey: KEY, queryFn: fetchExamSchedules })
}

export function useCreateExamSchedule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (values: ExamScheduleFormValues) => {
      const { error } = await supabase.from('exam_schedules').insert({
        title: values.title.trim(),
        exam_type: values.exam_type,
        class_id: values.class_id || null,
        subject_id: values.subject_id || null,
        exam_date: values.exam_date,
        start_time: values.start_time,
        end_time: values.end_time,
        room: values.room?.trim() || null,
        supervisor_id: values.supervisor_id || null,
        exam_id: values.exam_id || null,
        note: values.note?.trim() || null,
      })
      if (error) throw error
    },
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: KEY })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'exam_schedules',
        recordId: values.title,
        newData: { exam_date: values.exam_date },
      })
    },
  })
}

export function useUpdateExamSchedule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; values: ExamScheduleFormValues }) => {
      const { error } = await supabase
        .from('exam_schedules')
        .update({
          title: input.values.title.trim(),
          exam_type: input.values.exam_type,
          class_id: input.values.class_id || null,
          subject_id: input.values.subject_id || null,
          exam_date: input.values.exam_date,
          start_time: input.values.start_time,
          end_time: input.values.end_time,
          room: input.values.room?.trim() || null,
          supervisor_id: input.values.supervisor_id || null,
          exam_id: input.values.exam_id || null,
          note: input.values.note?.trim() || null,
        })
        .eq('id', input.id)
      if (error) throw error
    },
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: KEY })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'exam_schedules',
        recordId: input.id,
      })
    },
  })
}

export function useDeleteExamSchedule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('exam_schedules')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: KEY })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'exam_schedules',
        recordId: id,
      })
    },
  })
}
