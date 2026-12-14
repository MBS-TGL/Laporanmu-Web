import type { UrlViewCodec } from '../../shared/view/useUrlView'

/** Bentuk filter tab Beasiswa di URL. */
export interface ScholarshipsView {
  search: string
  type: string
  page: number
}

export const SCHOLARSHIPS_VIEW_PARAMS = ['beasiswa_q', 'beasiswa_jenis', 'bHal'] as const

const TYPE_VALUES: readonly string[] = ['internal', 'eksternal']

/**
 * Codec filter Beasiswa. Berada di tab dalam halaman Santri; kunci jenis
 * berprefiks `beasiswa_` dan paginasi `bHal` supaya tidak bentrok dengan tab
 * lain yang berbagi query string (`?tab=`).
 */
export const SCHOLARSHIPS_CODEC: UrlViewCodec<ScholarshipsView> = {
  parse: (params) => {
    const page = Number(params.get('bHal') ?? '1')
    const type = params.get('beasiswa_jenis') ?? ''
    return {
      search: params.get('beasiswa_q') ?? '',
      type: TYPE_VALUES.includes(type) ? type : '',
      page: Number.isFinite(page) && page > 0 ? page : 1,
    }
  },
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    const setOrDelete = (key: string, value: string) => {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setOrDelete('beasiswa_q', view.search)
    setOrDelete('beasiswa_jenis', view.type)
    setOrDelete('bHal', view.page > 1 ? String(view.page) : '')
    return next
  },
  defaults: () => ({ search: '', type: '', page: 1 }),
}
