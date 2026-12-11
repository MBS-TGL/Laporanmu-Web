import { supabase } from '../../lib/supabase'
import type {
  CurriculumDoc,
  CurriculumDocFormValues,
  LmsMaterial,
  LmsMaterialFormValues,
  LmsSubmission,
  Supervision,
  SupervisionFormValues,
} from './types'

const DOC_SELECT =
  'id, subject_id, kind, grade, title, description, file_url, issued_at, subjects(id, name)'

export async function fetchCurriculumDocs(): Promise<CurriculumDoc[]> {
  const { data, error } = await supabase
    .from('curriculum_docs')
    .select(DOC_SELECT)
    .is('deleted_at', null)
    .order('issued_at', { ascending: false, nullsFirst: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as CurriculumDoc[]
}

export async function createCurriculumDoc(values: CurriculumDocFormValues): Promise<void> {
  const { error } = await supabase.from('curriculum_docs').insert({
    subject_id: values.subject_id || null,
    kind: values.kind,
    grade: values.grade?.trim() || null,
    title: values.title.trim(),
    description: values.description?.trim() || null,
    file_url: values.file_url?.trim() || null,
    issued_at: values.issued_at || null,
  })
  if (error) throw error
}

export async function updateCurriculumDoc(
  id: string,
  values: CurriculumDocFormValues,
): Promise<void> {
  const { error } = await supabase
    .from('curriculum_docs')
    .update({
      subject_id: values.subject_id || null,
      kind: values.kind,
      grade: values.grade?.trim() || null,
      title: values.title.trim(),
      description: values.description?.trim() || null,
      file_url: values.file_url?.trim() || null,
      issued_at: values.issued_at || null,
    })
    .eq('id', id)
  if (error) throw error
}

export async function softDeleteCurriculumDoc(id: string): Promise<void> {
  const { error } = await supabase
    .from('curriculum_docs')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

const SUPERVISION_SELECT =
  'id, supervisor_id, employee_id, scheduled_at, score, findings, follow_up, status, supervisor:employees!supervisions_supervisor_id_fkey(id, name), employee:employees!supervisions_employee_id_fkey(id, name)'

export async function fetchSupervisions(): Promise<Supervision[]> {
  const { data, error } = await supabase
    .from('supervisions')
    .select(SUPERVISION_SELECT)
    .is('deleted_at', null)
    .order('scheduled_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as Supervision[]
}

export async function createSupervision(values: SupervisionFormValues): Promise<void> {
  const { error } = await supabase.from('supervisions').insert({
    supervisor_id: values.supervisor_id || null,
    employee_id: values.employee_id,
    scheduled_at: values.scheduled_at,
    score: values.score ?? null,
    findings: values.findings?.trim() || null,
    follow_up: values.follow_up?.trim() || null,
    status: values.status,
  })
  if (error) throw error
}

export async function updateSupervision(
  id: string,
  values: SupervisionFormValues,
): Promise<void> {
  const { error } = await supabase
    .from('supervisions')
    .update({
      supervisor_id: values.supervisor_id || null,
      employee_id: values.employee_id,
      scheduled_at: values.scheduled_at,
      score: values.score ?? null,
      findings: values.findings?.trim() || null,
      follow_up: values.follow_up?.trim() || null,
      status: values.status,
    })
    .eq('id', id)
  if (error) throw error
}

export async function softDeleteSupervision(id: string): Promise<void> {
  const { error } = await supabase
    .from('supervisions')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

// ─────────────────────────────────────────────────────────────
// LMS: materi & tugas (0132)
// ─────────────────────────────────────────────────────────────
export async function fetchLmsMaterials(): Promise<LmsMaterial[]> {
  const { data, error } = await supabase
    .from('lms_materials')
    .select('id, title, description, file_url, kind, published_at, due_at, class_id, subject_id, classes(name), subjects(name)')
    .is('deleted_at', null)
    .order('published_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as LmsMaterial[]
}

export async function createLmsMaterial(values: LmsMaterialFormValues): Promise<void> {
  const { error } = await supabase.from('lms_materials').insert({
    title: values.title.trim(),
    description: values.description?.trim() || null,
    file_url: values.file_url?.trim() || null,
    kind: values.kind,
    published_at: values.published_at || null,
    due_at: values.due_at || null,
    class_id: values.class_id || null,
    subject_id: values.subject_id || null,
  })
  if (error) throw error
}

export async function softDeleteLmsMaterial(id: string): Promise<void> {
  const { error } = await supabase
    .from('lms_materials')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

// ─────────────────────────────────────────────────────────────
// LMS: pengumpulan tugas (0138)
// ─────────────────────────────────────────────────────────────
const SUBMISSION_SELECT =
  'id, material_id, student_id, file_url, note, status, score, submitted_at, material:lms_materials(title), student:students(name, classes!students_class_id_fkey(name))'

export async function fetchLmsSubmissions(): Promise<LmsSubmission[]> {
  const { data, error } = await supabase
    .from('lms_submissions')
    .select(SUBMISSION_SELECT)
    .is('deleted_at', null)
    .order('submitted_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as LmsSubmission[]
}

export async function gradeLmsSubmission(id: string, score: number): Promise<void> {
  const { error } = await supabase
    .from('lms_submissions')
    .update({
      score,
      status: 'graded',
      graded_at: new Date().toISOString(),
      graded_by: (await supabase.auth.getUser()).data.user?.id ?? null,
    })
    .eq('id', id)
  if (error) throw error
}
