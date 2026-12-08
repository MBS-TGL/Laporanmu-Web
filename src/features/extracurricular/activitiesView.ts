import type { UrlViewCodec } from '../../shared/view/useUrlView'

export type CoachFilter = 'coached' | 'uncoached'
export type ActivitySort = 'name_asc' | 'name_desc' | 'members_asc' | 'members_desc'

const SORTS: ActivitySort[] = ['name_asc', 'name_desc', 'members_asc', 'members_desc']

/** Bentuk filter Ekstrakurikuler di URL. */
export interface ActivitiesView {
  search: string
  coach: CoachFilter | ''
  coachId: string
  sort: ActivitySort | ''
  page: number
}

export const ACTIVITIES_VIEW_PARAMS = ['q', 'pembina', 'pembina_id', 'urut', 'eHal'] as const

/**
 * Codec filter Ekstrakurikuler.
 *
 * `sort` ikut di URL karena urutan daftar adalah bagian dari tampilan yang
 * dibagikan (mis. "urutkan anggota terbanyak"). Nilai tak dikenal jatuh ke
 * default agar tautan usang tidak mengirim query aneh.
 */
export const ACTIVITIES_CODEC: UrlViewCodec<ActivitiesView> = {
  parse: (params) => {
    const coach = params.get('pembina')
    const sort = params.get('urut')
    const page = Number(params.get('eHal') ?? '1')
    return {
      search: params.get('q') ?? '',
      coach: coach === 'coached' || coach === 'uncoached' ? coach : '',
      coachId: params.get('pembina_id') ?? '',
      sort: SORTS.includes(sort as ActivitySort) ? (sort as ActivitySort) : '',
      page: Number.isFinite(page) && page > 0 ? page : 1,
    }
  },
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    const setOrDelete = (key: string, value: string) => {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setOrDelete('q', view.search)
    setOrDelete('pembina', view.coach)
    setOrDelete('pembina_id', view.coachId)
    setOrDelete('urut', view.sort)
    setOrDelete('eHal', view.page > 1 ? String(view.page) : '')
    return next
  },
  defaults: () => ({ search: '', coach: '', coachId: '', sort: '', page: 1 }),
}
