import type { UrlViewCodec } from '../../shared/view/useUrlView'
import type { InstrumentKind } from './types'

export type InstrumentKindFilter = 'all' | InstrumentKind
export type InstrumentStatusFilter = 'all' | 'terbit' | 'draft'

const KINDS: InstrumentKindFilter[] = ['all', 'akpd', 'sosiometri', 'mbti', 'edom']

/** Bentuk filter tab Kelola Angket di URL. */
export interface InstrumentsView {
  search: string
  kind: InstrumentKindFilter
  status: InstrumentStatusFilter
  page: number
}

export const INSTRUMENTS_VIEW_PARAMS = ['q', 'jenis', 'terbit', 'hal'] as const

/**
 * Codec filter tab Kelola.
 *
 * Kunci `q` sengaja sama dengan tab Hasil (`ResultsTab`) karena keduanya
 * mencari entitas yang berbeda (angket vs respons); halaman tidak pernah
 * menampilkan keduanya sekaligus. `page` ikut di URL supaya tautan ke
 * halaman 2 mendarat di halaman 2.
 */
export const INSTRUMENTS_CODEC: UrlViewCodec<InstrumentsView> = {
  parse: (params) => {
    const kind = params.get('jenis')
    const status = params.get('terbit')
    const page = Number(params.get('hal') ?? '1')
    return {
      search: params.get('q') ?? '',
      kind: KINDS.includes(kind as InstrumentKindFilter) ? (kind as InstrumentKindFilter) : 'all',
      status: status === 'terbit' || status === 'draft' ? status : 'all',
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
    setOrDelete('jenis', view.kind === 'all' ? '' : view.kind)
    setOrDelete('terbit', view.status === 'all' ? '' : view.status)
    setOrDelete('hal', view.page > 1 ? String(view.page) : '')
    return next
  },
  defaults: () => ({ search: '', kind: 'all', status: 'all', page: 1 }),
}
