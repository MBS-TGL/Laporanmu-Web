export type SubjectActiveFilter = '' | 'active' | 'inactive'

/**
 * Tampilan daftar mata pelajaran: satu bentuk untuk state halaman, query URL,
 * dan tampilan tersimpan.
 */
export interface SubjectView {
  search: string
  category: string | undefined
  curriculumGroup: string | undefined
  phase: string | undefined
  activeFilter: SubjectActiveFilter
  page: number
}

const ACTIVE_FILTERS: readonly SubjectActiveFilter[] = ['active', 'inactive']
const CURRICULUM_GROUPS: readonly string[] = ['A', 'B']

export const SUBJECT_VIEW_PARAMS = ['q', 'category', 'kurmer', 'phase', 'status', 'page'] as const

function pick<T extends string>(value: string | null, allowed: readonly T[]): T | undefined {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : undefined
}

export function defaultSubjectView(): SubjectView {
  return {
    search: '',
    category: undefined,
    curriculumGroup: undefined,
    phase: undefined,
    activeFilter: '',
    page: 1,
  }
}

export function parseSubjectView(params: URLSearchParams): SubjectView {
  const page = Number(params.get('page'))
  return {
    search: params.get('q') ?? '',
    category: params.get('category') || undefined,
    curriculumGroup: pick(params.get('kurmer'), CURRICULUM_GROUPS),
    phase: params.get('phase') || undefined,
    activeFilter: pick(params.get('status'), ACTIVE_FILTERS) ?? '',
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

export function serializeSubjectView(view: SubjectView, prev?: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(prev)
  for (const key of SUBJECT_VIEW_PARAMS) next.delete(key)

  if (view.search) next.set('q', view.search)
  if (view.category) next.set('category', view.category)
  if (view.curriculumGroup) next.set('kurmer', view.curriculumGroup)
  if (view.phase) next.set('phase', view.phase)
  if (view.activeFilter) next.set('status', view.activeFilter)
  if (view.page > 1) next.set('page', String(view.page))

  return next
}

/** Ringkasan manusiawi untuk daftar tampilan tersimpan. */
export function describeSubjectView(view: SubjectView): string {
  const parts: string[] = []
  if (view.search.trim()) parts.push(`cari "${view.search.trim()}"`)
  parts.push(
    view.activeFilter === 'active'
      ? 'mapel aktif'
      : view.activeFilter === 'inactive'
        ? 'mapel nonaktif'
        : 'semua mapel',
  )
  if (view.category) parts.push(`kelompok ${view.category}`)
  if (view.curriculumGroup) parts.push(`KurMer ${view.curriculumGroup}`)
  if (view.phase) parts.push(`fase ${view.phase}`)
  return parts.join(' · ')
}

export const SUBJECT_CODEC = {
  parse: parseSubjectView,
  serialize: serializeSubjectView,
  defaults: defaultSubjectView,
}
