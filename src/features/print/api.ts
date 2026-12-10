import { supabase } from '../../lib/supabase'
import { useQuery } from '@tanstack/react-query'

export interface PrintClass {
  id: string
  name: string
  grade: string | null
  homeroom_employee?: { name: string } | null
}

export interface PrintStudent {
  id: string
  name: string
  registration_code: string
  nisn: string | null
  gender: 'L' | 'P' | null
  class_id: string | null
  photo_url?: string | null
}

/** Kelas untuk pemilih dokumen. Tanpa pagination: jumlah kelas kecil. */
export async function fetchPrintClasses(): Promise<PrintClass[]> {
  const { data, error } = await supabase
    .from('classes')
    .select('id, name, grade, homeroom_employee:employees!classes_homeroom_employee_id_fkey(name)')
    .is('deleted_at', null)
    .order('name')
  if (error) throw error
  return (data ?? []) as unknown as PrintClass[]
}

/** Santri aktif satu kelas, urut nama (urutan daftar hadir resmi). */
export async function fetchPrintStudents(classId: string): Promise<PrintStudent[]> {
  const { data, error } = await supabase
    .from('students')
    .select('id, name, registration_code, nisn, gender, class_id, photo_url')
    .eq('class_id', classId)
    .eq('status', 'active')
    .is('deleted_at', null)
    .order('name')
  if (error) throw error
  return (data ?? []) as PrintStudent[]
}

export interface PrintExam {
  id: string
  title: string
  duration_minutes: number
  exam_type: string
  class_subject_id: string
  class_subject?: {
    classes?: { id: string; name: string } | null
    subjects?: { name: string } | null
    teacher?: { name: string } | null
  } | null
}

/** Sesi ujian yang sudah dipublikasikan, untuk kartu ujian. */
export async function fetchPrintExams(): Promise<PrintExam[]> {
  const { data, error } = await supabase
    .from('cbt_exams')
    .select(
      `id, title, duration_minutes, exam_type, class_subject_id,
       class_subject:class_subjects(
         classes(id, name),
         subjects(name),
         teacher:employees(name)
       )`,
    )
    .eq('is_published', true)
    .order('created_at', { ascending: false })
    .limit(60)
  if (error) throw error
  return (data ?? []) as unknown as PrintExam[]
}

export function usePrintClasses() {
  return useQuery({
    queryKey: ['print', 'classes'],
    queryFn: fetchPrintClasses,
    staleTime: 5 * 60 * 1000,
  })
}

export function usePrintStudents(classId: string | undefined) {
  return useQuery({
    queryKey: ['print', 'students', classId],
    queryFn: () => fetchPrintStudents(classId as string),
    enabled: Boolean(classId),
  })
}

export function usePrintExams() {
  return useQuery({
    queryKey: ['print', 'exams'],
    queryFn: fetchPrintExams,
    staleTime: 2 * 60 * 1000,
  })
}
