import type { UrlViewCodec } from '../../shared/view/useUrlView'
import type { PointRuleSort, ReportKind } from './types'

/** Bentuk filter Aturan Poin di URL. */
export interface RulesView {
  search: string
  category: string
  kind: ReportKind
  sort: PointRuleSort | ''
  dir: 'asc' | 'desc' | ''
  page: number
}

export const RULES_VIEW_PARAMS = ['q', 'kategori', 'tipe', 'urut', 'arah', 'hal'] as const

/**
 * Codec filter Aturan Poin.
 *
 * `page` ikut di URL karena daftar ini disaring di server: tanpa nomor halaman
 * di URL, membuka tautan halaman 3 selalu mendarat di halaman 1. Nilai tak
 * dikenal (tautan usang) jatuh ke default, bukan diteruskan ke query.
 */
export const RULES_CODEC: UrlViewCodec<RulesView> = {
  parse: (params) => {
    const sort = params.get('urut')
    const dir = params.get('arah')
    const kind = params.get('tipe')
    const page = Number(params.get('hal') ?? '1')
    return {
      search: params.get('q') ?? '',
      category: params.get('kategori') ?? '',
      kind: kind === 'negative' || kind === 'positive' ? kind : '',
      sort: sort === 'name' || sort === 'points' ? sort : '',
      dir: dir === 'asc' || dir === 'desc' ? dir : '',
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
    setOrDelete('kategori', view.category)
    setOrDelete('tipe', view.kind)
    setOrDelete('urut', view.sort)
    setOrDelete('arah', view.dir)
    setOrDelete('hal', view.page > 1 ? String(view.page) : '')
    return next
  },
  defaults: () => ({ search: '', category: '', kind: '', sort: '', dir: '', page: 1 }),
}
