import type { UrlViewCodec } from '../../shared/view/useUrlView'

/** Bentuk filter Ruang di URL. */
export interface RoomsView {
  search: string
}

export const ROOMS_VIEW_PARAMS = ['ruang_q'] as const

/**
 * Codec pencarian tab Ruang.
 *
 * `YearsTab` (tab utama halaman Tahun Akademik) memakai `q` untuk pencariannya.
 * Kunci `ruang_q` menjaga kedua tab tidak saling menimpa saat pengguna
 * berpindah tab.
 */
export const ROOMS_CODEC: UrlViewCodec<RoomsView> = {
  parse: (params) => ({ search: params.get('ruang_q') ?? '' }),
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    if (view.search) next.set('ruang_q', view.search)
    else next.delete('ruang_q')
    return next
  },
  defaults: () => ({ search: '' }),
}
