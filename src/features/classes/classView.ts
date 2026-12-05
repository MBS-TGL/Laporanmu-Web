import type { ClassSort } from './types'

/**
 * Tampilan daftar kelas: satu bentuk untuk state halaman, query URL, dan
 * tampilan tersimpan.
 */
export interface ClassView {
  search: string
  academicYearId: string | undefined
  grade: string | undefined
  major: string | undefined
  /** Hanya kelas yang belum punya wali kelas. */
  noHomeroom: boolean
  /** Hanya kelas tanpa santri. */
  emptyClass: boolean
  sortBy: ClassSort | undefined
  page: number
}

const SORTS: readonly ClassSort[] = [
  'name_asc',
  'name_desc',
  'grade_asc',
  'grade_desc',
  'count_desc',
  'count_asc',
]

export const CLASS_VIEW_PARAMS = [
  'q',
  'year',
  'grade',
  'major',
  'noHomeroom',
  'empty',
  'sort',
  'page',
] as const

function pickSort(value: string | null): ClassSort | undefined {
  return value && (SORTS as readonly string[]).includes(value) ? (value as ClassSort) : undefined
}

export function defaultClassView(): ClassView {
  return {
    search: '',
    academicYearId: undefined,
    grade: undefined,
    major: undefined,
    noHomeroom: false,
    emptyClass: false,
    sortBy: undefined,
    page: 1,
  }
}

export function parseClassView(params: URLSearchParams): ClassView {
  const page = Number(params.get('page'))
  return {
    search: params.get('q') ?? '',
    academicYearId: params.get('year') || undefined,
    grade: params.get('grade') || undefined,
    major: params.get('major') || undefined,
    noHomeroom: params.get('noHomeroom') === '1',
    emptyClass: params.get('empty') === '1',
    sortBy: pickSort(params.get('sort')),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

export function serializeClassView(view: ClassView, prev?: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(prev)
  for (const key of CLASS_VIEW_PARAMS) next.delete(key)

  if (view.search) next.set('q', view.search)
  if (view.academicYearId) next.set('year', view.academicYearId)
  if (view.grade) next.set('grade', view.grade)
  if (view.major) next.set('major', view.major)
  if (view.noHomeroom) next.set('noHomeroom', '1')
  if (view.emptyClass) next.set('empty', '1')
  if (view.sortBy) next.set('sort', view.sortBy)
  if (view.page > 1) next.set('page', String(view.page))

  return next
}

const SORT_LABEL: Record<ClassSort, string> = {
  name_asc: 'Nama A–Z',
  name_desc: 'Nama Z–A',
  grade_asc: 'Tingkat rendah–tinggi',
  grade_desc: 'Tingkat tinggi–rendah',
  count_desc: 'Santri terbanyak',
  count_asc: 'Santri tersedikit',
}

/** Jumlah filter lanjutan aktif, tanpa pencarian. */
export function countClassFilters(view: ClassView): number {
  return [view.academicYearId, view.grade, view.major, view.noHomeroom, view.emptyClass, view.sortBy]
    .filter(Boolean).length
}

/** Ringkasan manusiawi untuk daftar tampilan tersimpan. */
export function describeClassView(view: ClassView): string {
  const parts: string[] = []
  if (view.search.trim()) parts.push(`cari "${view.search.trim()}"`)
  parts.push('kelas aktif')
  if (view.grade) parts.push(`tingkat ${view.grade}`)
  if (view.major) parts.push(`jurusan ${view.major}`)
  if (view.noHomeroom) parts.push('tanpa wali')
  if (view.emptyClass) parts.push('kelas kosong')
  if (view.sortBy) parts.push(`urut ${SORT_LABEL[view.sortBy].toLowerCase()}`)
  return parts.join(' · ')
}

export const CLASS_CODEC = {
  parse: parseClassView,
  serialize: serializeClassView,
  defaults: defaultClassView,
}
