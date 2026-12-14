import { supabase } from '../../lib/supabase'
import { hardDelete, hardDeleteMany } from '../../shared/api/crud'
import { ilikeTerm } from '../../shared/utils/postgrestFilter'
import type {
  EmployeeCategory,
  EmployeeCategoryFormValues,
  Employee,
  TeacherFilters,
  EmployeeFormValues,
  EmployeeSort,
  EmployeeStatus,
  LeaveFormValues,
  LeaveStatus,
  PayrollFormValues,
  PayrollItem,
  PayrollRun,
  PayrollRunFormValues,
  PayrollRunStatus,
  StaffDocument,
  StaffDocumentFormValues,
  StaffLeave,
} from './types'

type TeacherQuery = ReturnType<ReturnType<typeof supabase.from>['select']>

function applyTeacherFilters(
  query: TeacherQuery,
  filters: Omit<TeacherFilters, 'page' | 'pageSize'>,
): TeacherQuery {
  const { search, status, gender, subject, type, employeeCategory, missingWa } = filters
  let q = query
  // Nilai disanitasi: `.or()` memakai koma/tanda kurung sebagai sintaks.
  const searchTerm = ilikeTerm(search)
  if (searchTerm) {
    q = q.or(`name.ilike.${searchTerm},nbm.ilike.${searchTerm},subject.ilike.${searchTerm}`)
  }
  if (status) q = q.eq('status', status)
  if (gender) q = q.eq('gender', gender)
  if (subject) q = q.eq('subject', subject)
  if (type) q = q.eq('type', type)
  if (employeeCategory) q = q.eq('employee_category', employeeCategory)
  // or() kedua di level query yang sama digabung AND oleh PostgREST
  if (missingWa) q = q.or('phone.is.null,phone.eq.""')
  return q
}

// Urutan server-side — dipakai ekspor; daftar di halaman tetap sortir ulang di memori
function applyEmployeeSort(query: TeacherQuery, sortBy?: EmployeeSort): TeacherQuery {
  switch (sortBy) {
    case 'name_desc':
      return query.order('name', { ascending: false })
    case 'nbm_asc':
      return query.order('nbm', { ascending: true, nullsFirst: false })
    case 'nbm_desc':
      return query.order('nbm', { ascending: false, nullsFirst: false })
    case 'status_asc':
      return query.order('status', { ascending: true })
    case 'status_desc':
      return query.order('status', { ascending: false })
    case 'join_desc':
      return query.order('join_date', { ascending: false, nullsFirst: false })
    case 'join_asc':
      return query.order('join_date', { ascending: true, nullsFirst: false })
    default:
      return query.order('name', { ascending: true })
  }
}

export async function fetchEmployees(filters: TeacherFilters): Promise<{ data: Employee[]; total: number }> {
  const { page, pageSize, sortBy } = filters
  const from = (page - 1) * pageSize

  const query = applyTeacherFilters(
    supabase.from('employees').select('*', { count: 'exact' }).is('deleted_at', null),
    filters,
  )

  const { data, count, error } = await applyEmployeeSort(query, sortBy).range(
    from,
    from + pageSize - 1,
  )

  if (error) throw error
  return { data: (data ?? []) as Employee[], total: count ?? 0 }
}

// Versi tanpa pagination — untuk ekspor (mengikuti filter aktif di halaman)
export async function fetchAllEmployees(
  filters: Omit<TeacherFilters, 'page' | 'pageSize'>,
): Promise<Employee[]> {
  const query = applyTeacherFilters(
    supabase.from('employees').select('*').is('deleted_at', null),
    filters,
  )
  const { data, error } = await applyEmployeeSort(query, filters.sortBy)
  if (error) throw error
  return (data ?? []) as Employee[]
}

export async function fetchEmployeesByIds(ids: string[]): Promise<Employee[]> {
  if (ids.length === 0) return []
  const { data, error } = await supabase
    .from('employees')
    .select('*')
    .is('deleted_at', null)
    .in('id', ids)
    .order('name', { ascending: true })
  if (error) throw error
  return (data ?? []) as Employee[]
}

const PHOTO_BUCKET = 'teacher-photo'

/** Unggah foto (data URL hasil compressImage) ke Storage — simpan URL publik, bukan base64 di DB */
async function uploadTeacherPhoto(dataUrl: string): Promise<string> {
  const blob = await (await fetch(dataUrl)).blob()
  const ext = blob.type === 'image/png' ? 'png' : 'jpg'
  const fileName = `teacher_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(fileName, blob, { contentType: blob.type || 'image/jpeg' })
  if (error) throw new Error(`Gagal mengunggah foto: ${error.message}`)
  const { data } = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(fileName)
  return data.publicUrl
}

/** Foto dari form: data URL yang baru dipilih → unggah; URL storage lama → pertahankan */
async function resolvePhotoUrl(photoUrl?: string | null): Promise<string | null> {
  if (!photoUrl) return null
  return photoUrl.startsWith('data:') ? uploadTeacherPhoto(photoUrl) : photoUrl
}

/** Payload form — satu sumber untuk insert & update agar kolomnya selalu sinkron */
async function teacherFormPayload(values: EmployeeFormValues) {
  return {
    name: values.name,
    nbm: values.nbm || null,
    subject: values.subject || null,
    gender: values.gender ?? null,
    phone: values.phone || null,
    email: values.email || null,
    status: values.status,
    join_date: values.join_date || null,
    nik: values.nik || null,
    nip: values.nip || null,
    nuptk: values.nuptk || null,
    notes: values.notes || null,
    address: values.address || null,
    photo_url: await resolvePhotoUrl(values.photo_url),
    employment_status: values.employment_status || 'GTY',
    type: values.type || 'guru',
    birth_place: values.birth_place || null,
    birth_date: values.birth_date || null,
    teaching_hours: values.teaching_hours ?? null,
    last_education: values.last_education || null,
    major: values.major || null,
    graduation_year: values.graduation_year ?? null,
    work_days: values.work_days?.length ? values.work_days : null,
    fingerspot_name: values.fingerspot_name || null,
    employee_category: values.employee_category || null,
    religion: values.religion || null,
    marital_status: values.marital_status || null,
    ktp_address: values.ktp_address || null,
    rfid_no: values.rfid_no || null,
  }
}

export async function createTeacher(values: EmployeeFormValues): Promise<Employee> {
  const { data, error } = await supabase
    .from('employees')
    .insert(await teacherFormPayload(values))
    .select('*')
    .single()

  if (error) throw error
  return data as Employee
}

export async function updateTeacher(id: string, values: EmployeeFormValues): Promise<Employee> {
  const { data, error } = await supabase
    .from('employees')
    .update(await teacherFormPayload(values))
    .eq('id', id)
    .select('*')
    .single()

  if (error) throw error
  return data as Employee
}

/** Sematkan / lepas guru dari urutan atas daftar */
export async function setEmployeePinned(id: string, isPinned: boolean): Promise<void> {
  const { error } = await supabase.from('employees').update({ is_pinned: isPinned }).eq('id', id)
  if (error) throw error
}

export async function softDeleteTeacher(id: string): Promise<void> {
  const { error } = await supabase
    .from('employees')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

/** Arsip massal guru (soft delete) — dipakai bulk bar EmployeesPage */
export async function softDeleteEmployeesBulk(ids: string[]): Promise<void> {
  const { error } = await supabase
    .from('employees')
    .update({ deleted_at: new Date().toISOString() })
    .in('id', ids)
  if (error) throw error
}

/** Ubah status massal guru (aktif/nonaktif/cuti) — dipakai bulk bar EmployeesPage */
export async function setEmployeeStatusBulk(ids: string[], status: EmployeeStatus): Promise<void> {
  const { error } = await supabase.from('employees').update({ status }).in('id', ids)
  if (error) throw error
}

export async function nbmExists(nbm: string, excludeId?: string): Promise<boolean> {
  if (!nbm) return false
  let query = supabase
    .from('employees')
    .select('id', { count: 'exact', head: true })
    .eq('nbm', nbm)
  if (excludeId) query = query.neq('id', excludeId)
  const { count, error } = await query
  if (error) throw error
  return (count ?? 0) > 0
}

// ------------------------------------------------------------
// Arsip guru (soft delete) & pemulihan
// ------------------------------------------------------------
export async function fetchArchivedEmployees(search?: string): Promise<Employee[]> {
  let query = supabase
    .from('employees')
    .select('*')
    .not('deleted_at', 'is', null)
    .order('deleted_at', { ascending: false })
    .limit(200)

  const archivedSearch = ilikeTerm(search)
  if (archivedSearch) {
    query = query.or(
      `name.ilike.${archivedSearch},nbm.ilike.${archivedSearch},subject.ilike.${archivedSearch}`,
    )
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as Employee[]
}

export async function restoreTeacher(id: string): Promise<void> {
  const { error } = await supabase.from('employees').update({ deleted_at: null }).eq('id', id)
  if (error) throw error
}

export async function restoreEmployeesBulk(ids: string[]): Promise<void> {
  if (ids.length === 0) return
  const { error } = await supabase.from('employees').update({ deleted_at: null }).in('id', ids)
  if (error) throw error
}

/** Hapus permanen guru dari database — HANYA di Arsip Guru, gated `canDelete`. */
export async function hardDeleteTeacher(id: string): Promise<void> {
  await hardDelete('employees', id)
}

/** Hapus permanen massal guru — HANYA di Arsip Guru, gated `canDelete`. */
export async function hardDeleteEmployeesBulk(ids: string[]): Promise<void> {
  await hardDeleteMany('employees', ids)
}

// ------------------------------------------------------------
// Impor massal guru (insert biasa, chunk per 500 baris —
// chunk gagal diulang per baris agar baris valid tetap masuk)
// ------------------------------------------------------------
export interface ImportTeacherPayload {
  name: string
  nbm?: string
  nip?: string
  nuptk?: string
  nik?: string
  subject?: string
  gender?: string
  status?: string
  type?: string
  employment_status?: string
  phone?: string
  email?: string
  join_date?: string
  birth_place?: string
  birth_date?: string
  teaching_hours?: number
  last_education?: string
  major?: string
  graduation_year?: number
  address?: string
  fingerspot_name?: string
  notes?: string
}

export interface ImportTeacherResult {
  row_index: number
  ok: boolean
  error: string | null
}

const IMPORT_CHUNK_SIZE = 500

function importPayload(values: ImportTeacherPayload) {
  return {
    name: values.name,
    nbm: values.nbm || null,
    nip: values.nip || null,
    nuptk: values.nuptk || null,
    nik: values.nik || null,
    subject: values.subject || null,
    gender: values.gender || null,
    status: values.status || 'active',
    type: values.type || 'guru',
    employment_status: values.employment_status || 'GTY',
    phone: values.phone || null,
    email: values.email || null,
    join_date: values.join_date || null,
    birth_place: values.birth_place || null,
    birth_date: values.birth_date || null,
    teaching_hours: values.teaching_hours ?? null,
    last_education: values.last_education || null,
    major: values.major || null,
    graduation_year: values.graduation_year ?? null,
    address: values.address || null,
    fingerspot_name: values.fingerspot_name || null,
    notes: values.notes || null,
  }
}

export async function importEmployees(rows: ImportTeacherPayload[]): Promise<ImportTeacherResult[]> {
  const results: ImportTeacherResult[] = []
  for (let i = 0; i < rows.length; i += IMPORT_CHUNK_SIZE) {
    const chunk = rows.slice(i, i + IMPORT_CHUNK_SIZE)
    const { error } = await supabase
      .from('employees')
      .insert(chunk.map(importPayload))
    if (!error) {
      for (let j = 0; j < chunk.length; j++) {
        results.push({ row_index: i + j + 1, ok: true, error: null })
      }
    } else {
      // fallback per baris — pesan error spesifik per baris
      for (let j = 0; j < chunk.length; j++) {
        const { error: rowError } = await supabase
          .from('employees')
          .insert(importPayload(chunk[j]))
        results.push({
          row_index: i + j + 1,
          ok: !rowError,
          error: rowError ? rowError.message : null,
        })
      }
    }
  }
  return results
}

/** NBM yang sudah terdaftar — untuk pra-cek duplikat sebelum impor */
export async function fetchExistingNbms(): Promise<string[]> {
  const { data, error } = await supabase
    .from('employees')
    .select('nbm')
    .is('deleted_at', null)
    .not('nbm', 'is', null)
  if (error) throw error
  return (data ?? []).map((r) => (r as { nbm: string }).nbm.trim().toLowerCase())
}

// ------------------------------------------------------------
// Kategori pegawai (master employee_categories, 0110)
// ------------------------------------------------------------

const EMPLOYEE_CATEGORY_COLUMNS = 'key, label, sort_order, is_active'

export async function fetchEmployeeCategories(): Promise<EmployeeCategory[]> {
  const { data, error } = await supabase
    .from('employee_categories')
    .select(EMPLOYEE_CATEGORY_COLUMNS)
    .order('sort_order', { ascending: true })
    .order('label', { ascending: true })
  if (error) throw error
  return (data ?? []) as EmployeeCategory[]
}

export async function createEmployeeCategory(
  values: EmployeeCategoryFormValues,
): Promise<EmployeeCategory> {
  const { data, error } = await supabase
    .from('employee_categories')
    .insert({
      key: values.key.trim(),
      label: values.label.trim(),
      sort_order: values.sort_order,
      is_active: values.is_active,
    })
    .select(EMPLOYEE_CATEGORY_COLUMNS)
    .single()
  if (error) throw error
  return data as EmployeeCategory
}

export async function updateEmployeeCategory(
  key: string,
  values: EmployeeCategoryFormValues,
): Promise<void> {
  const { error } = await supabase
    .from('employee_categories')
    .update({
      label: values.label.trim(),
      sort_order: values.sort_order,
      is_active: values.is_active,
    })
    .eq('key', key)
  if (error) throw error
}

export async function deleteEmployeeCategory(key: string): Promise<void> {
  const { error } = await supabase.from('employee_categories').delete().eq('key', key)
  if (error) throw error
}

/** Key kategori yang sudah dipakai (untuk validasi unik sebelum simpan). */
export async function employeeCategoryKeyExists(
  key: string,
  excludeKey?: string,
): Promise<boolean> {
  if (!key) return false
  let query = supabase
    .from('employee_categories')
    .select('key', { count: 'exact', head: true })
    .eq('key', key)
  if (excludeKey) query = query.neq('key', excludeKey)
  const { count, error } = await query
  if (error) throw error
  return (count ?? 0) > 0
}

// ─────────────────────────────────────────────────────────────
// Cuti & Izin pegawai (0130)
// ─────────────────────────────────────────────────────────────
const LEAVE_SELECT = 'id, employee_id, kind, start_date, end_date, reason, status, decision_note, employee:employees(id, name)'

export async function fetchStaffLeaves(): Promise<StaffLeave[]> {
  const { data, error } = await supabase
    .from('staff_leaves')
    .select(LEAVE_SELECT)
    .is('deleted_at', null)
    .order('start_date', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as StaffLeave[]
}

export async function createStaffLeave(values: LeaveFormValues): Promise<void> {
  const { error } = await supabase.from('staff_leaves').insert({
    employee_id: values.employee_id,
    kind: values.kind,
    start_date: values.start_date,
    end_date: values.end_date,
    reason: values.reason?.trim() || null,
  })
  if (error) throw error
}

export async function setStaffLeaveStatus(
  id: string,
  status: LeaveStatus,
  decidedBy: string | null,
  note?: string | null,
): Promise<void> {
  const { error } = await supabase
    .from('staff_leaves')
    .update({
      status,
      decided_by: decidedBy,
      decided_at: new Date().toISOString(),
      decision_note: note?.trim() || null,
    })
    .eq('id', id)
  if (error) throw error
}

export async function softDeleteStaffLeave(id: string): Promise<void> {
  const { error } = await supabase
    .from('staff_leaves')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

// ─────────────────────────────────────────────────────────────
// Dokumen & Kontrak pegawai (0130)
// ─────────────────────────────────────────────────────────────
const DOCUMENT_SELECT = 'id, employee_id, kind, title, number, issued_date, expiry_date, file_url, note, employee:employees(id, name)'

export async function fetchStaffDocuments(): Promise<StaffDocument[]> {
  const { data, error } = await supabase
    .from('staff_documents')
    .select(DOCUMENT_SELECT)
    .is('deleted_at', null)
    .order('issued_date', { ascending: false, nullsFirst: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as StaffDocument[]
}

export async function createStaffDocument(values: StaffDocumentFormValues): Promise<void> {
  const { error } = await supabase.from('staff_documents').insert({
    employee_id: values.employee_id,
    kind: values.kind,
    title: values.title.trim(),
    number: values.number?.trim() || null,
    issued_date: values.issued_date || null,
    expiry_date: values.expiry_date || null,
    file_url: values.file_url?.trim() || null,
    note: values.note?.trim() || null,
  })
  if (error) throw error
}

export async function updateStaffDocument(
  id: string,
  values: StaffDocumentFormValues,
): Promise<void> {
  const { error } = await supabase
    .from('staff_documents')
    .update({
      employee_id: values.employee_id,
      kind: values.kind,
      title: values.title.trim(),
      number: values.number?.trim() || null,
      issued_date: values.issued_date || null,
      expiry_date: values.expiry_date || null,
      file_url: values.file_url?.trim() || null,
      note: values.note?.trim() || null,
    })
    .eq('id', id)
  if (error) throw error
}

export async function softDeleteStaffDocument(id: string): Promise<void> {
  const { error } = await supabase
    .from('staff_documents')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

// ─────────────────────────────────────────────────────────────
// Payroll pegawai (0132) + periode (0137)
// ─────────────────────────────────────────────────────────────
const PAYROLL_SELECT =
  'id, employee_id, run_id, period_start, base_amount, allowances, deductions, note, employee:employees(id, name), run:payroll_runs(period_start, period_end, status)'

export async function fetchPayrollItems(): Promise<PayrollItem[]> {
  const { data, error } = await supabase
    .from('payroll_items')
    .select(PAYROLL_SELECT)
    .is('deleted_at', null)
    .order('period_start', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as PayrollItem[]
}

export async function createPayrollItem(values: PayrollFormValues): Promise<void> {
  const { error } = await supabase.from('payroll_items').insert({
    employee_id: values.employee_id,
    run_id: values.run_id,
    period_start: values.period_start,
    base_amount: values.base_amount,
    allowances: values.allowances,
    deductions: values.deductions,
    note: values.note?.trim() || null,
  })
  if (error) throw error
}

export async function softDeletePayrollItem(id: string): Promise<void> {
  const { error } = await supabase
    .from('payroll_items')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

export async function fetchPayrollRuns(): Promise<PayrollRun[]> {
  const { data, error } = await supabase
    .from('payroll_runs')
    .select('id, period_start, period_end, status, note, finalized_at, rkas_item_id, rkas:rkas_items(label)')
    .is('deleted_at', null)
    .order('period_start', { ascending: false })
    .limit(200)
  if (error) throw error
  return (data ?? []) as unknown as PayrollRun[]
}

export async function createPayrollRun(values: PayrollRunFormValues): Promise<void> {
  const { error } = await supabase.from('payroll_runs').insert({
    period_start: values.period_start,
    period_end: values.period_end || null,
    note: values.note?.trim() || null,
    rkas_item_id: values.rkas_item_id || null,
  })
  if (error) throw error
}

export async function setPayrollRunStatus(id: string, status: PayrollRunStatus): Promise<void> {
  const { error } = await supabase.from('payroll_runs').update({ status }).eq('id', id)
  if (error) throw error
}
