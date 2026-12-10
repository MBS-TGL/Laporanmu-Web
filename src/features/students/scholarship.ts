import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { logAudit } from '../../shared/utils/auditLogger'

export interface Scholarship {
  id: string
  student_id: string
  name: string
  type: 'internal' | 'eksternal'
  amount: number
  period_start: string
  period_end: string | null
  status: 'active' | 'ended'
  note: string | null
  student?: { id: string; name: string; classes?: { name: string } | null } | null
}

const KEY = ['students', 'scholarships']

export async function fetchScholarships(): Promise<Scholarship[]> {
  const { data, error } = await supabase
    .from('scholarships')
    // `students` punya TIGA FK ke `classes` (class_id, last_class_id,
    // previous_class_id), jadi embed `classes(name)` polos DITOLAK PostgREST
    // dengan PGRST201 dan seluruh tab Beasiswa gagal dimuat. Nama FK wajib.
    .select(
      'id, student_id, name, type, amount, period_start, period_end, status, note, student:students(id, name, classes!students_class_id_fkey(name))',
    )
    .is('deleted_at', null)
    .order('period_start', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as Scholarship[]
}

export function useScholarships() {
  return useQuery({ queryKey: KEY, queryFn: fetchScholarships })
}

export function useCreateScholarship() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (values: {
      student_id: string
      name: string
      type: Scholarship['type']
      amount: number
      period_start: string
      period_end?: string
      note?: string
    }) => {
      const { error } = await supabase.from('scholarships').insert({
        student_id: values.student_id,
        name: values.name.trim(),
        type: values.type,
        amount: values.amount,
        period_start: values.period_start,
        period_end: values.period_end || null,
        note: values.note?.trim() || null,
      })
      if (error) throw error
    },
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: KEY })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'scholarships',
        recordId: values.student_id,
        newData: { name: values.name, amount: values.amount },
      })
    },
  })
}

export function useDeleteScholarship() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('scholarships')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: KEY })
      void logAudit({ action: 'DELETE', source: 'MASTER', tableName: 'scholarships', recordId: id })
    },
  })
}
