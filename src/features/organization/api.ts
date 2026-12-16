import { supabase } from '../../lib/supabase'
import { softDelete } from '../../shared/api/crud'
import { academicYearStart } from './academicYear'
import type {
  AssignmentFormValues,
  DocumentSignerOverride,
  PositionAssignment,
  PositionFormValues,
  Signer,
  StaffPosition,
} from './types'

const POSITION_SELECT = 'id, key, label, label_ar, description, group_key, sort_order, is_signing, deleted_at, created_at'

export async function listPositions(): Promise<StaffPosition[]> {
  const { data, error } = await supabase
    .from('staff_positions')
    .select(POSITION_SELECT)
    .is('deleted_at', null)
    .order('group_key')
    .order('sort_order')
  if (error) throw error
  return (data ?? []) as StaffPosition[]
}

export async function createPosition(values: PositionFormValues): Promise<StaffPosition> {
  const label = values.label.trim()
  // Key diturunkan dari label, bukan diketik pengguna: key hanya dipakai
  // resolve_signer() dan seeder, sehingga tidak perlu dipilih di UI.
  const { data, error } = await supabase
    .from('staff_positions')
    .insert({
      key: slugify(label),
      label,
      label_ar: values.label_ar?.trim() || null,
      description: values.description?.trim() || null,
      group_key: values.group_key,
      sort_order: values.sort_order,
      is_signing: values.is_signing,
    })
    .select(POSITION_SELECT)
    .single()
  if (error) throw error
  return data as StaffPosition
}

export async function updatePosition(
  id: string,
  values: PositionFormValues,
): Promise<StaffPosition> {
  const { data, error } = await supabase
    .from('staff_positions')
    .update({
      label: values.label.trim(),
      label_ar: values.label_ar?.trim() || null,
      description: values.description?.trim() || null,
      group_key: values.group_key,
      sort_order: values.sort_order,
      is_signing: values.is_signing,
    })
    .eq('id', id)
    .select(POSITION_SELECT)
    .single()
  if (error) throw error
  return data as StaffPosition
}

export async function deletePosition(id: string): Promise<void> {
  return softDelete('staff_positions', id)
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'jabatan'
}

const ASSIGNMENT_SELECT = `
  id, position_id, employee_id, academic_year_id, entity_id,
  started_at, ended_at, is_primary, decree_no, note, signature_url, deleted_at, created_at,
  staff_positions ( key, label, group_key ),
  employees ( id, name, photo_url ),
  academic_years ( id, name )
`

const ASSIGNMENT_SELECT_LEGACY = ASSIGNMENT_SELECT.replace(' signature_url,', '')

function assignmentQuery(select: string, academicYearId?: string) {
  let query = supabase
    .from('position_assignments')
    .select(select)
    .is('deleted_at', null)
    .order('is_primary', { ascending: false })
    .order('created_at', { ascending: true })
  if (academicYearId) query = query.eq('academic_year_id', academicYearId)
  return query
}

export async function listAssignments(academicYearId?: string): Promise<PositionAssignment[]> {
  let result = await assignmentQuery(ASSIGNMENT_SELECT, academicYearId)
  if (result.error && (result.error.code === '42703' || /signature_url/.test(result.error.message))) {
    result = await assignmentQuery(ASSIGNMENT_SELECT_LEGACY, academicYearId)
  }
  if (result.error) throw result.error
  return (result.data ?? []) as unknown as PositionAssignment[]
}

export async function createAssignment(
  values: AssignmentFormValues,
): Promise<PositionAssignment> {
  const { data, error } = await supabase
    .from('position_assignments')
    .insert({
      position_id: values.position_id,
      employee_id: values.employee_id,
      academic_year_id: values.academic_year_id,
      started_at: values.started_at,
      ended_at: values.ended_at || null,
      is_primary: values.is_primary,
      decree_no: values.decree_no?.trim() || null,
      note: values.note?.trim() || null,
    })
    .select(ASSIGNMENT_SELECT)
    .single()
  if (error) throw error
  return data as unknown as PositionAssignment
}

export async function updateAssignment(
  id: string,
  values: AssignmentFormValues,
): Promise<PositionAssignment> {
  const { data, error } = await supabase
    .from('position_assignments')
    .update({
      position_id: values.position_id,
      employee_id: values.employee_id,
      academic_year_id: values.academic_year_id,
      started_at: values.started_at,
      ended_at: values.ended_at || null,
      is_primary: values.is_primary,
      decree_no: values.decree_no?.trim() || null,
      note: values.note?.trim() || null,
    })
    .eq('id', id)
    .select(ASSIGNMENT_SELECT)
    .single()
  if (error) throw error
  return data as unknown as PositionAssignment
}

export async function deleteAssignment(id: string): Promise<void> {
  return softDelete('position_assignments', id)
}

/**
 * Pesan ramah untuk pelanggaran unique index penugasan.
 *
 * Pelanggaran unique dikenali dari `code` 23505 ATAU dari teks pesan, karena
 * respons PostgREST bisa datang tanpa `code` (mis. 409) sementara pesannya
 * tetap menyebut nama index. Tanpa fallback teks, pengguna hanya melihat
 * modal yang tidak menutup tanpa penjelasan apa pun.
 */
export function assignmentErrorMessage(err: unknown): string {
  const error = err as { code?: string; message?: string; status?: number } | null
  const message = error?.message ?? ''
  const isUnique = error?.code === '23505' || message.includes('duplicate key value')

  if (isUnique) {
    if (message.includes('position_assignments_primary_unique')) {
      return 'Jabatan ini sudah punya pemegang utama di tahun ajaran yang sama. Lepas status utama baris lain lebih dulu.'
    }
    return 'Guru ini sudah tercatat pada jabatan yang sama di tahun ajaran tersebut.'
  }
  if (error?.code === 'P0001' || message.includes('terkunci')) {
    if (message.includes('tidak berada dalam tahun ajaran')) {
      return 'Tanggal mulai bertugas tidak cocok dengan tahun ajaran yang dipilih. Sesuaikan salah satunya.'
    }
    return 'Tahun ajaran ini terkunci. Buka kunci tahun di halaman Tahun Akademik untuk mengubah penugasan.'
  }
  if (error?.status === 409) {
    return 'Data ini sudah ada. Periksa kombinasi jabatan, guru, dan tahun ajaran.'
  }
  return message || 'Gagal menyimpan penugasan'
}

/** RPC resolve_signer: sumber nama penanda tangan rapor dan surat. */
export async function resolveSigner(
  positionKey: string,
  academicYearId?: string,
): Promise<Signer> {
  const { data, error } = await supabase.rpc('resolve_signer', {
    p_position_key: positionKey,
    p_academic_year_id: academicYearId ?? null,
  })
  if (error) throw error
  return (data ?? { found: false, reason: 'Jabatan belum ditetapkan' }) as Signer
}

const SIGNATURE_BUCKET = 'signature-specimens'
const MIGRATION_HINT =
  'Skema penanda tangan belum tersedia. Jalankan migrasi 0169_organization_signers.sql.'

type SchemaError = { code?: string; message?: string } | null | undefined

function isMissingSchema(error: SchemaError): boolean {
  if (!error) return false
  const code = error.code ?? ''
  const message = error.message ?? ''
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST205' ||
    /does not exist|could not find the table|column .* does not exist/i.test(message)
  )
}

export function signerErrorMessage(err: unknown): string {
  const error = err as SchemaError
  if (isMissingSchema(error)) return MIGRATION_HINT
  if (err instanceof Error && err.message) return err.message
  return error?.message || 'Gagal menyimpan penanda tangan'
}

export async function listDocumentSigners(): Promise<DocumentSignerOverride[]> {
  const { data, error } = await supabase
    .from('document_signers')
    .select('id, document_key, position_id, entity_id')
    .order('document_key')
  if (error) {
    if (isMissingSchema(error)) return []
    throw error
  }
  return (data ?? []) as DocumentSignerOverride[]
}

async function uploadSignatureSpecimen(dataUrl: string): Promise<string> {
  const blob = await (await fetch(dataUrl)).blob()
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg'
  const fileName = `signature_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage
    .from(SIGNATURE_BUCKET)
    .upload(fileName, blob, { contentType: blob.type || 'image/png' })
  if (error) throw new Error(`Gagal mengunggah spesimen TTD: ${error.message}`)
  const { data } = supabase.storage.from(SIGNATURE_BUCKET).getPublicUrl(fileName)
  return data.publicUrl
}

export interface SaveSignerConfigInput {
  documentKey: string
  positionId: string
  assignmentId: string | null
  decreeNo: string | null
  specimenDataUrl?: string | null
  removeSpecimen?: boolean
  currentSignatureUrl?: string | null
}

export interface SaveSignerConfigResult {
  assignmentId: string | null
  decreeNo: string | null
  signatureUrl: string | null
  specimenUploaded: boolean
  mappingAction: 'INSERT' | 'UPDATE'
}

/**
 * Simpan pemetaan dokumen, Nomor SK, dan spesimen TTD dalam satu alur.
 * Pemetaan selalu di-upsert; SK dan spesimen hanya disentuh bila jabatan
 * terpilih punya pemegang utama.
 */
export async function saveSignerConfig(
  input: SaveSignerConfigInput,
): Promise<SaveSignerConfigResult> {
  const { data: existing, error: existingError } = await supabase
    .from('document_signers')
    .select('id')
    .eq('document_key', input.documentKey)
    .maybeSingle()
  if (existingError) {
    if (isMissingSchema(existingError)) throw new Error(MIGRATION_HINT)
    throw existingError
  }

  const mappingAction: 'INSERT' | 'UPDATE' = existing ? 'UPDATE' : 'INSERT'
  const mappingError = existing
    ? (
        await supabase
          .from('document_signers')
          .update({ position_id: input.positionId })
          .eq('id', (existing as { id: string }).id)
      ).error
    : (
        await supabase.from('document_signers').insert({
          document_key: input.documentKey,
          position_id: input.positionId,
        })
      ).error
  if (mappingError) {
    if (isMissingSchema(mappingError)) throw new Error(MIGRATION_HINT)
    throw mappingError
  }

  if (!input.assignmentId) {
    return {
      assignmentId: null,
      decreeNo: null,
      signatureUrl: null,
      specimenUploaded: false,
      mappingAction,
    }
  }

  let signatureUrl: string | null = input.currentSignatureUrl ?? null
  let specimenUploaded = false
  if (input.specimenDataUrl) {
    signatureUrl = await uploadSignatureSpecimen(input.specimenDataUrl)
    specimenUploaded = true
  } else if (input.removeSpecimen) {
    signatureUrl = null
  }

  const patch: Record<string, unknown> = {
    decree_no: (input.decreeNo ?? '').trim() || null,
  }
  if (input.specimenDataUrl || input.removeSpecimen) {
    patch.signature_url = signatureUrl
  }

  const { error: updateError } = await supabase
    .from('position_assignments')
    .update(patch)
    .eq('id', input.assignmentId)
  if (updateError) {
    if (isMissingSchema(updateError)) throw new Error(MIGRATION_HINT)
    throw updateError
  }

  return {
    assignmentId: input.assignmentId,
    decreeNo: (input.decreeNo ?? '').trim() || null,
    signatureUrl,
    specimenUploaded,
    mappingAction,
  }
}

export interface CopyAssignmentsResult {
  copied: number
  skipped: number
  sourceName: string
  targetName: string
}

/**
 * Salin penugasan jabatan dari periode sumber ke periode tujuan.
 * Penugasan yang sudah ada dilewati, termasuk bentrok pemegang utama.
 */
export async function copyAssignmentsFromYear(
  sourceYearId: string,
  targetYearId: string,
): Promise<CopyAssignmentsResult> {
  if (sourceYearId === targetYearId) throw new Error('Periode tujuan harus berbeda dari sumber')
  const { data: yearsData, error: yearsError } = await supabase
    .from('academic_years')
    .select('id, name, start_date, is_locked, deleted_at')
    .in('id', [sourceYearId, targetYearId])
  if (yearsError) throw yearsError
  const years = (yearsData ?? []) as {
    id: string
    name: string
    start_date: string | null
    is_locked: boolean | null
    deleted_at: string | null
  }[]
  const source = years.find((row) => row.id === sourceYearId)
  const target = years.find((row) => row.id === targetYearId)
  if (!source || !target || source.deleted_at || target.deleted_at) {
    throw new Error('Tahun ajaran sumber atau tujuan tidak ditemukan')
  }
  if (target.is_locked) throw new Error(`Tahun ajaran tujuan "${target.name}" terkunci`)

  const { data: sourceRows, error: sourceError } = await supabase
    .from('position_assignments')
    .select('*')
    .eq('academic_year_id', sourceYearId)
    .is('deleted_at', null)
  if (sourceError) throw sourceError
  const sourceAssignments = (sourceRows ?? []) as Record<string, unknown>[]
  if (sourceAssignments.length === 0) {
    return { copied: 0, skipped: 0, sourceName: source.name, targetName: target.name }
  }

  const { data: targetRows, error: targetError } = await supabase
    .from('position_assignments')
    .select('position_id, employee_id, is_primary')
    .eq('academic_year_id', targetYearId)
    .is('deleted_at', null)
  if (targetError) throw targetError

  const existingPairs = new Set<string>()
  const primaryPositions = new Set<string>()
  for (const row of (targetRows ?? []) as {
    position_id: string
    employee_id: string
    is_primary: boolean
  }[]) {
    existingPairs.add(`${row.position_id}|${row.employee_id}`)
    if (row.is_primary) primaryPositions.add(row.position_id)
  }

  const targetStart =
    target.start_date ?? academicYearStart(target.name)?.format('YYYY-MM-DD') ?? null
  if (!targetStart) {
    throw new Error(`Periode tujuan "${target.name}" belum memiliki tanggal mulai`)
  }
  const toInsert: Record<string, unknown>[] = []
  let skipped = 0

  for (const row of sourceAssignments) {
    const positionId = String(row.position_id ?? '')
    const employeeId = String(row.employee_id ?? '')
    const key = `${positionId}|${employeeId}`
    if (existingPairs.has(key)) {
      skipped += 1
      continue
    }
    const isPrimary = Boolean(row.is_primary)
    if (isPrimary && primaryPositions.has(positionId)) {
      skipped += 1
      continue
    }
    const clone: Record<string, unknown> = { ...row }
    delete clone.id
    delete clone.created_at
    delete clone.updated_at
    delete clone.deleted_at
    clone.academic_year_id = targetYearId
    clone.position_id = positionId
    clone.employee_id = employeeId
    clone.started_at = targetStart
    clone.ended_at = null
    delete clone.entity_id
    toInsert.push(clone)
    existingPairs.add(key)
    if (isPrimary) primaryPositions.add(positionId)
  }

  if (toInsert.length > 0) {
    const { error: insertError } = await supabase
      .from('position_assignments')
      .insert(toInsert)
    if (insertError) {
      if (insertError.code === '23505') {
        throw new Error('Sebagian penugasan bentrok dengan data periode tujuan. Muat ulang lalu coba lagi.')
      }
      throw insertError
    }
  }

  return {
    copied: toInsert.length,
    skipped,
    sourceName: source.name,
    targetName: target.name,
  }
}
