import type { UrlViewCodec } from '../../shared/view/useUrlView'

/** Bentuk filter Rekap Prestasi di URL. */
export interface AchievementsView {
  search: string
  academicYearId: string
  semester: string
  classId: string
  type: string
  page: number
}

export const ACHIEVEMENTS_VIEW_PARAMS = [
  'q',
  'prestasi_ta',
  'prestasi_sem',
  'prestasi_kelas',
  'prestasi_jenis',
  'pHal',
] as const

/**
 * Codec filter Rekap Prestasi.
 *
 * Berada di tab dalam halaman Santri. Kunci filter berprefiks `prestasi_`
 * dan paginasi `pHal` supaya tidak bentrok dengan tab Santri lain yang
 * berbagi query string (`?tab=`).
 */
export const ACHIEVEMENTS_CODEC: UrlViewCodec<AchievementsView> = {
  parse: (params) => {
    const page = Number(params.get('pHal') ?? '1')
    return {
      search: params.get('q') ?? '',
      academicYearId: params.get('prestasi_ta') ?? '',
      semester: params.get('prestasi_sem') ?? '',
      classId: params.get('prestasi_kelas') ?? '',
      type: params.get('prestasi_jenis') ?? '',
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
    setOrDelete('prestasi_ta', view.academicYearId)
    setOrDelete('prestasi_sem', view.semester)
    setOrDelete('prestasi_kelas', view.classId)
    setOrDelete('prestasi_jenis', view.type)
    setOrDelete('pHal', view.page > 1 ? String(view.page) : '')
    return next
  },
  defaults: () => ({
    search: '',
    academicYearId: '',
    semester: '',
    classId: '',
    type: '',
    page: 1,
  }),
}
