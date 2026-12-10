import type { UrlViewCodec } from '../../shared/view/useUrlView'
import type { ObligationStatus } from './sppUtil'

export type ObligationStatusFilter = ObligationStatus | 'semua' | 'tunggakan'

const STATUSES: ObligationStatusFilter[] = ['semua', 'tunggakan', 'belum', 'kurang', 'lunas']

/** Bentuk filter Kewajiban (tab Tagihan) di URL. */
export interface ObligationsView {
  search: string
  status: ObligationStatusFilter
  page: number
}

export const OBLIGATIONS_VIEW_PARAMS = ['qq', 'sstatus', 'shal'] as const

/**
 * Codec filter Kewajiban.
 *
 * Kuncinya sengaja berbeda dari `arrearsView` (`q`/`status`/`hal`): kedua tab
 * hidup di route Keuangan yang sama, jadi kalau kuncinya sama, filter Tagihan
 * akan tertimpa filter Tunggakan saat pengguna berpindah tab.
 */
export const OBLIGATIONS_CODEC: UrlViewCodec<ObligationsView> = {
  parse: (params) => {
    const status = params.get('sstatus')
    const page = Number(params.get('shal') ?? '1')
    return {
      search: params.get('qq') ?? '',
      status: STATUSES.includes(status as ObligationStatusFilter)
        ? (status as ObligationStatusFilter)
        : 'semua',
      page: Number.isFinite(page) && page > 0 ? page : 1,
    }
  },
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    const setOrDelete = (key: string, value: string) => {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setOrDelete('qq', view.search)
    setOrDelete('sstatus', view.status === 'semua' ? '' : view.status)
    setOrDelete('shal', view.page > 1 ? String(view.page) : '')
    return next
  },
  defaults: () => ({ search: '', status: 'semua', page: 1 }),
}
