export type TeacherStatus = 'active' | 'inactive' | 'on_leave'
export type TeacherType = 'guru' | 'pengabdian' | 'karyawan'
export type TeacherEmployment = 'GTY' | 'GTT' | 'Honorer' | 'PNS' | 'ASNP3K'
export type Gender = 'L' | 'P'

export const WORK_DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const

export interface Teacher {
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
  status: TeacherStatus
  join_date: string | null
  address: string | null
  notes: string | null
  photo_url: string | null
  // Field tambahan (migration 0044)
  employment_status: TeacherEmployment | null
  type: TeacherType | null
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

export interface TeacherFormValues {
  name: string
  nbm?: string
  subject?: string
  gender?: Gender
  phone?: string
  email?: string
  status: TeacherStatus
  join_date?: string
  nik?: string
  nip?: string
  nuptk?: string
  notes?: string
  address?: string
  photo_url?: string
  employment_status?: TeacherEmployment
  type?: TeacherType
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

export type TeacherSort =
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
  status?: TeacherStatus
  gender?: Gender
  /** Filter mapel — server-side (dipakai ekspor) & client-side di halaman */
  subject?: string
  /** Jenis tugas: guru / pengabdian / karyawan */
  type?: TeacherType
  /** Kategori pegawai (0110) */
  employeeCategory?: string
  /** Guru tanpa nomor WhatsApp */
  missingWa?: boolean
  sortBy?: TeacherSort
  page: number
  pageSize: number
}

export const TEACHER_TYPE_LABEL: Record<TeacherType, string> = {
  guru: 'Guru',
  pengabdian: 'Pengabdian',
  karyawan: 'Karyawan',
}

export const TEACHER_STATUS_LABEL: Record<TeacherStatus, string> = {
  active: 'Aktif',
  inactive: 'Nonaktif',
  on_leave: 'Cuti',
}

export const TEACHER_EMPLOYMENT_LABEL: Record<TeacherEmployment, string> = {
  GTY: 'Tetap Yayasan (GTY/KTY)',
  GTT: 'Tidak Tetap (GTT/KTT)',
  Honorer: 'Honorer',
  PNS: 'PNS DPK',
  ASNP3K: 'ASN P3K',
}
