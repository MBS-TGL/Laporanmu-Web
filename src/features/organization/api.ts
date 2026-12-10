import { supabase } from '../../lib/supabase'
import { softDelete } from '../../shared/api/crud'
import type {
  AssignmentFormValues,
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
  started_at, ended_at, is_primary, decree_no, note, deleted_at, created_at,
  staff_positions ( key, label, group_key ),
  employees ( id, name, photo_url ),
  academic_years ( id, name )
`

export async function listAssignments(academicYearId?: string): Promise<PositionAssignment[]> {
  let query = supabase
    .from('position_assignments')
    .select(ASSIGNMENT_SELECT)
    .is('deleted_at', null)
    .order('is_primary', { ascending: false })
    .order('created_at', { ascending: true })
  if (academicYearId) query = query.eq('academic_year_id', academicYearId)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as unknown as PositionAssignment[]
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

/** RPC resolve_signer — sumber nama penanda tangan rapor dan surat. */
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
