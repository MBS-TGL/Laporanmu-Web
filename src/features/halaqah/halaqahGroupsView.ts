import type { UrlViewCodec } from '../../shared/view/useUrlView'

/** Bentuk filter Kelompok Halaqah di URL. */
export interface HalaqahGroupsView {
  search: string
  gender: 'L' | 'P' | ''
  page: number
}

export const HALAQAH_GROUPS_VIEW_PARAMS = ['q', 'kelompok_gender', 'gHal'] as const

/**
 * Codec filter tab Kelompok.
 *
 * Halaman Halaqah punya beberapa tab (Setoran, Presensi, Penilaian) yang
 * berbagi satu query string. Prefiks `kelompok_`/`gHal` menjaga filter
 * kelompok tidak menimpa filter tab lain.
 */
export const HALAQAH_GROUPS_CODEC: UrlViewCodec<HalaqahGroupsView> = {
  parse: (params) => {
    const gender = params.get('kelompok_gender')
    const page = Number(params.get('gHal') ?? '1')
    return {
      search: params.get('q') ?? '',
      gender: gender === 'L' || gender === 'P' ? gender : '',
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
    setOrDelete('kelompok_gender', view.gender)
    setOrDelete('gHal', view.page > 1 ? String(view.page) : '')
    return next
  },
  defaults: () => ({ search: '', gender: '', page: 1 }),
}
