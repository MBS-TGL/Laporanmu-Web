import type { Gender, EmployeeSort, EmployeeStatus, EmployeeType } from './types'
import { EMPLOYEE_STATUS_LABEL, EMPLOYEE_TYPE_LABEL } from './types'

/**
 * Tampilan daftar guru: satu bentuk untuk state halaman, query URL, dan
 * tampilan tersimpan.
 */
export interface EmployeeView {
  search: string
  status: EmployeeStatus | ''
  gender: Gender | undefined
  subject: string | undefined
  type: EmployeeType | undefined
  /** Kategori pegawai (master employee_categories). */
  employeeCategory: string | undefined
  /** Hanya guru tanpa nomor WhatsApp. */
  missingWa: boolean
  sortBy: EmployeeSort | undefined
  page: number
}

const STATUSES: readonly EmployeeStatus[] = ['active', 'inactive', 'on_leave']
const GENDERS: readonly Gender[] = ['L', 'P']
const TYPES = Object.keys(EMPLOYEE_TYPE_LABEL) as EmployeeType[]
const SORTS: readonly EmployeeSort[] = [
  'name_asc',
  'name_desc',
  'nbm_asc',
  'nbm_desc',
  'status_asc',
  'status_desc',
  'join_desc',
  'join_asc',
]

export const EMPLOYEE_VIEW_PARAMS = [
  'q',
  'status',
  'gender',
  'subject',
  'type',
  'kategori',
  'wa',
  'sort',
  'page',
] as const

function pick<T extends string>(value: string | null, allowed: readonly T[]): T | undefined {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : undefined
}

export function defaultEmployeeView(): EmployeeView {
  return {
    search: '',
    status: '',
    gender: undefined,
    subject: undefined,
    type: undefined,
    employeeCategory: undefined,
    missingWa: false,
    sortBy: undefined,
    page: 1,
  }
}

export function parseEmployeeView(params: URLSearchParams): EmployeeView {
  const page = Number(params.get('page'))
  return {
    search: params.get('q') ?? '',
    status: pick(params.get('status'), STATUSES) ?? '',
    gender: pick(params.get('gender'), GENDERS),
    subject: params.get('subject') || undefined,
    type: pick(params.get('type'), TYPES),
    employeeCategory: params.get('kategori') || undefined,
    missingWa: params.get('wa') === 'missing',
    sortBy: pick(params.get('sort'), SORTS),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

export function serializeEmployeeView(view: EmployeeView, prev?: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(prev)
  for (const key of EMPLOYEE_VIEW_PARAMS) next.delete(key)

  if (view.search) next.set('q', view.search)
  if (view.status) next.set('status', view.status)
  if (view.gender) next.set('gender', view.gender)
  if (view.subject) next.set('subject', view.subject)
  if (view.type) next.set('type', view.type)
  if (view.employeeCategory) next.set('kategori', view.employeeCategory)
  if (view.missingWa) next.set('wa', 'missing')
  if (view.sortBy) next.set('sort', view.sortBy)
  if (view.page > 1) next.set('page', String(view.page))

  return next
}

/** Jumlah filter lanjutan aktif, tanpa pencarian dan status. */
export function countEmployeeFilters(view: EmployeeView): number {
  return [view.subject, view.type, view.employeeCategory, view.sortBy, view.missingWa].filter(Boolean).length
}

/** Ringkasan manusiawi untuk daftar tampilan tersimpan. */
export function describeEmployeeView(
  view: EmployeeView,
  categoryLabel: (key: string) => string = (k) => k,
): string {
  const parts: string[] = []
  if (view.search.trim()) parts.push(`cari "${view.search.trim()}"`)
  parts.push(view.status ? EMPLOYEE_STATUS_LABEL[view.status].toLowerCase() : 'semua guru')
  if (view.gender) parts.push(view.gender === 'L' ? 'putra' : 'putri')
  if (view.subject) parts.push(`mapel ${view.subject}`)
  if (view.type) parts.push(EMPLOYEE_TYPE_LABEL[view.type].toLowerCase())
  if (view.employeeCategory) parts.push(categoryLabel(view.employeeCategory).toLowerCase())
  if (view.missingWa) parts.push('tanpa WA')
  if (view.sortBy) {
    const label = SORT_LABEL[view.sortBy]
    if (label) parts.push(`urut ${label.toLowerCase()}`)
  }
  return parts.join(' · ')
}

export const SORT_LABEL: Record<EmployeeSort, string> = {
  name_asc: 'Nama A–Z',
  name_desc: 'Nama Z–A',
  nbm_asc: 'NBM kecil–besar',
  nbm_desc: 'NBM besar–kecil',
  status_asc: 'Status A–Z',
  status_desc: 'Status Z–A',
  join_desc: 'Bergabung terbaru',
  join_asc: 'Bergabung terlama',
}

export const TEACHER_SORT_OPTIONS = (Object.keys(SORT_LABEL) as EmployeeSort[]).map((value) => ({
  value,
  label: SORT_LABEL[value],
}))

/** Codec siap pakai untuk `useUrlView`. Identitasnya stabil (module scope). */
export const EMPLOYEE_CODEC = {
  parse: parseEmployeeView,
  serialize: serializeEmployeeView,
  defaults: defaultEmployeeView,
}
