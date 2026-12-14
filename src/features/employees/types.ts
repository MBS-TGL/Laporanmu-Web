export type EmployeeStatus = 'active' | 'inactive' | 'on_leave'
export type EmployeeType = 'guru' | 'pengabdian' | 'karyawan'
export type EmployeeEmployment = 'GTY' | 'GTT' | 'Honorer' | 'PNS' | 'ASNP3K'
export type Gender = 'L' | 'P'

export const WORK_DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const

export interface Employee {
  id: string
  profile_id: string | null
  name: string
  gender: Gender | null
  nik: string | null
  nip: string | null
  nuptk: string | null
  nbm: string | null
  phone: string | null
  email: string | null
  subject: string | null
  status: EmployeeStatus
  join_date: string | null
  address: string | null
  notes: string | null
  photo_url: string | null
  // Field tambahan (migration 0044)
  employment_status: EmployeeEmployment | null
  type: EmployeeType | null
  birth_place: string | null
  birth_date: string | null
  teaching_hours: number | null
  last_education: string | null
  major: string | null
  graduation_year: number | null
  work_days: string[] | null
  fingerspot_name: string | null
  // Field tambahan (migration 0110)
  employee_category: string | null
  religion: string | null
  marital_status: string | null
  ktp_address: string | null
  rfid_no: string | null
  is_pinned: boolean
  deleted_at: string | null
  created_at?: string
  updated_at?: string
}

export interface EmployeeFormValues {
  name: string
  nbm?: string
  subject?: string
  gender?: Gender
  phone?: string
  email?: string
  status: EmployeeStatus
  join_date?: string
  nik?: string
  nip?: string
  nuptk?: string
  notes?: string
  address?: string
  photo_url?: string
  employment_status?: EmployeeEmployment
  type?: EmployeeType
  birth_place?: string
  birth_date?: string
  teaching_hours?: number
  last_education?: string
  major?: string
  graduation_year?: number
  work_days?: string[]
  fingerspot_name?: string
  employee_category?: string
  religion?: string
  marital_status?: string
  ktp_address?: string
  rfid_no?: string
}

/** Kategori pegawai (master `employee_categories`, migrasi 0110). `key` = PK string. */
export interface EmployeeCategory {
  key: string
  label: string
  sort_order: number
  is_active: boolean
}

export interface EmployeeCategoryFormValues {
  key: string
  label: string
  sort_order: number
  is_active: boolean
}

/**
 * Cadangan tampilan saat query `employee_categories` belum termuat (mis. form
 * dibuka sebelum data siap). Bukan sumber kebenaran — data sebenarnya dibaca
 * dari tabel lewat `useEmployeeCategories()`.
 */
export const EMPLOYEE_CATEGORY_FALLBACK: EmployeeCategory[] = [
  { key: 'guru_tetap', label: 'Guru Tetap', sort_order: 10, is_active: true },
  { key: 'guru_tidak_tetap', label: 'Guru Tidak Tetap', sort_order: 20, is_active: true },
  { key: 'guru_ekskul', label: 'Guru Ekstrakurikuler', sort_order: 30, is_active: true },
  { key: 'administrasi', label: 'Administrasi', sort_order: 40, is_active: true },
  { key: 'pustakawan', label: 'Pustakawan', sort_order: 50, is_active: true },
  { key: 'keamanan', label: 'Keamanan', sort_order: 60, is_active: true },
  { key: 'kebersihan', label: 'Kebersihan', sort_order: 70, is_active: true },
  { key: 'lainnya', label: 'Lainnya', sort_order: 80, is_active: true },
]

/** Label kategori dari daftar master; jatuh ke `key` bila tidak ditemukan. */
export function employeeCategoryLabel(
  categories: EmployeeCategory[] | undefined,
  key?: string | null,
): string {
  if (!key) return ''
  const found = (categories ?? EMPLOYEE_CATEGORY_FALLBACK).find((c) => c.key === key)
  return found?.label ?? key
}

export type EmployeeSort =
  | 'name_asc'
  | 'name_desc'
  | 'nbm_asc'
  | 'nbm_desc'
  | 'status_asc'
  | 'status_desc'
  | 'join_desc'
  | 'join_asc'

export interface TeacherFilters {
  search?: string
  status?: EmployeeStatus
  gender?: Gender
  /** Filter mapel — server-side (dipakai ekspor) & client-side di halaman */
  subject?: string
  /** Jenis tugas: guru / pengabdian / karyawan */
  type?: EmployeeType
  /** Kategori pegawai (0110) */
  employeeCategory?: string
  /** Guru tanpa nomor WhatsApp */
  missingWa?: boolean
  sortBy?: EmployeeSort
  page: number
  pageSize: number
}

export const EMPLOYEE_TYPE_LABEL: Record<EmployeeType, string> = {
  guru: 'Guru',
  pengabdian: 'Pengabdian',
  karyawan: 'Karyawan',
}

export const EMPLOYEE_STATUS_LABEL: Record<EmployeeStatus, string> = {
  active: 'Aktif',
  inactive: 'Nonaktif',
  on_leave: 'Cuti',
}

export const EMPLOYEE_EMPLOYMENT_LABEL: Record<EmployeeEmployment, string> = {
  GTY: 'Tetap Yayasan (GTY/KTY)',
  GTT: 'Tidak Tetap (GTT/KTT)',
  Honorer: 'Honorer',
  PNS: 'PNS DPK',
  ASNP3K: 'ASN P3K',
}

// ─── Cuti & Izin (0130) ─────────────────────────────────────────────────────
export type LeaveKind = 'cuti' | 'izin' | 'sakit' | 'dinas_luar'
export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'

export const LEAVE_KIND_LABEL: Record<LeaveKind, string> = {
  cuti: 'Cuti',
  izin: 'Izin',
  sakit: 'Sakit',
  dinas_luar: 'Dinas Luar',
}

export const LEAVE_STATUS_LABEL: Record<LeaveStatus, string> = {
  pending: 'Menunggu',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  cancelled: 'Dibatalkan',
}

export interface StaffLeave {
  id: string
  employee_id: string
  kind: LeaveKind
  start_date: string
  end_date: string
  reason: string | null
  status: LeaveStatus
  decision_note: string | null
  employee?: { id: string; name: string } | null
}

export interface LeaveFormValues {
  employee_id: string
  kind: LeaveKind
  start_date: string
  end_date: string
  reason?: string
}

// ─── Dokumen & Kontrak (0130) ───────────────────────────────────────────────
export type StaffDocumentKind = 'sk' | 'kontrak' | 'sertifikat' | 'lainnya'

export const STAFF_DOCUMENT_KIND_LABEL: Record<StaffDocumentKind, string> = {
  sk: 'SK',
  kontrak: 'Kontrak',
  sertifikat: 'Sertifikat',
  lainnya: 'Lainnya',
}

export interface StaffDocument {
  id: string
  employee_id: string
  kind: StaffDocumentKind
  title: string
  number: string | null
  issued_date: string | null
  expiry_date: string | null
  file_url: string | null
  note: string | null
  employee?: { id: string; name: string } | null
}

export interface StaffDocumentFormValues {
  employee_id: string
  kind: StaffDocumentKind
  title: string
  number?: string
  issued_date?: string
  expiry_date?: string
  file_url?: string
  note?: string
}

// ─── Payroll (0132/0137) ───────────────────────────────────────────────────
export type PayrollRunStatus = 'draft' | 'final'

export interface PayrollRun {
  id: string
  period_start: string
  period_end: string | null
  status: PayrollRunStatus
  note: string | null
  finalized_at: string | null
  rkas_item_id: string | null
  rkas?: { label: string } | null
}

export interface PayrollRunFormValues {
  period_start: string
  period_end?: string
  note?: string
  rkas_item_id?: string
}

export interface PayrollItem {
  id: string
  employee_id: string
  run_id: string | null
  period_start: string
  base_amount: number
  allowances: number
  deductions: number
  note: string | null
  employee?: { id: string; name: string } | null
  run?: { period_start: string; period_end: string | null; status: PayrollRunStatus } | null
}

export interface PayrollFormValues {
  employee_id: string
  run_id: string
  period_start: string
  base_amount: number
  allowances: number
  deductions: number
  note?: string
}
