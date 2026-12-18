import { supabase } from '../../lib/supabase'
import { softDelete } from '../../shared/api/crud'
import { ilikeTerm } from '../../shared/utils/postgrestFilter'
import { createAnnouncement } from '../announcements/api'
import type {
  Admission,
  AdmissionFilters,
  AdmissionStage,
  AdmissionTest,
  AdmissionTestUpsert,
  ConversionInput,
} from './types'

const SELECT = '*'

export async function fetchAdmissions(filters: AdmissionFilters = {}): Promise<Admission[]> {
  let query = supabase
    .from('admissions')
    .select(SELECT)
    .order('created_at', { ascending: false })
    .limit(1000)

  query = filters.archived
    ? query.not('deleted_at', 'is', null)
    : query.is('deleted_at', null)

  if (filters.stage) query = query.eq('stage', filters.stage)
  // Nilai disanitasi: `.or()` memakai koma/tanda kurung sebagai sintaks, dan
  // nama orang/semua data pendaftaran bebas teks sehingga koma sangat mungkin.
  const searchTerm = ilikeTerm(filters.search)
  if (searchTerm) {
    query = query.or(
      `full_name.ilike.${searchTerm},registration_number.ilike.${searchTerm},parent_name.ilike.${searchTerm},origin_school.ilike.${searchTerm}`,
    )
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as Admission[]
}

export async function updateAdmissionStage(id: string, stage: AdmissionStage): Promise<void> {
  const { error } = await supabase.from('admissions').update({ stage }).eq('id', id)
  if (error) throw error
}

export async function updateAdmissionNotes(id: string, notes: string): Promise<void> {
  const { error } = await supabase
    .from('admissions')
    .update({ notes: notes.trim() || null })
    .eq('id', id)
  if (error) throw error
}

export async function updateAdmissionBatch(id: string, batch: string): Promise<void> {
  const { error } = await supabase
    .from('admissions')
    .update({ batch: batch.trim() || null })
    .eq('id', id)
  if (error) throw error
}

export interface RecheckPatch {
  recheck_docs?: Record<string, boolean>
  recheck_fee_paid?: boolean
  recheck_completed_at?: string | null
}

export async function updateAdmissionRecheck(id: string, patch: RecheckPatch): Promise<void> {
  const { error } = await supabase.from('admissions').update(patch).eq('id', id)
  if (error) throw error
}

export async function archiveAdmission(id: string): Promise<void> {
  await softDelete('admissions', id)
}

export async function restoreAdmission(id: string): Promise<void> {
  const { error } = await supabase.from('admissions').update({ deleted_at: null }).eq('id', id)
  if (error) throw error
}

export async function convertAdmission(input: ConversionInput): Promise<string> {
  const { data, error } = await supabase.rpc('convert_admission_to_student', {
    p_admission_id: input.admissionId,
    p_class_id: input.classId,
    p_registration_code: input.registrationCode?.trim() || null,
  })
  if (error) throw error
  return data as string
}

// ─── Tes seleksi ─────────────────────────────────────────────────────────────

export async function fetchAdmissionTests(): Promise<AdmissionTest[]> {
  const { data, error } = await supabase
    .from('admission_tests')
    .select('id, admission_id, test_type, scheduled_date, status, score, note')
    .is('deleted_at', null)
    .order('scheduled_date', { ascending: true })
  if (error) throw error
  return ((data ?? []) as AdmissionTest[]).map((row) => ({
    ...row,
    score: row.score === null ? null : Number(row.score),
  }))
}

export async function saveAdmissionTest(value: AdmissionTestUpsert): Promise<AdmissionTest> {
  const { id, ...rest } = value
  const query = id
    ? supabase.from('admission_tests').update(rest).eq('id', id)
    : supabase.from('admission_tests').insert(rest)
  const { data, error } = await query
    .select('id, admission_id, test_type, scheduled_date, status, score, note')
    .single()
  if (error) throw error
  return { ...(data as AdmissionTest), score: (data as AdmissionTest).score === null ? null : Number((data as AdmissionTest).score) }
}

// ─── Pengumuman hasil seleksi ───────────────────────────────────────────────

export async function publishAdmissionAnnouncement(
  batch: string,
  body: string,
  title?: string,
): Promise<void> {
  await createAnnouncement({
    title: title?.trim() || `Hasil Seleksi PPDB${batch && batch !== 'Tanpa gelombang' ? ` Gelombang ${batch}` : ''}`,
    body,
    category: 'Pengumuman',
    is_published: true,
    is_public: true,
    is_pinned: true,
    published_at: new Date().toISOString(),
  })
}
