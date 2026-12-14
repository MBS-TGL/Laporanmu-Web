import type { UrlViewCodec } from '../../shared/view/useUrlView'

/** Bentuk filter Rekap Prestasi di URL. */
export interface AchievementsView {
  search: string
  academicYearId: string
  semester: string
  classId: string
  type: string
  category: string
  level: string
  page: number
  /** Tampilan per lomba (grup) alih-alih per santri. */
  grouped: boolean
  /** Menampilkan prestasi terarsip (deleted_at terisi). */
  archived: boolean
}

export const ACHIEVEMENTS_VIEW_PARAMS = [
  'prestasi_q',
  'prestasi_ta',
  'prestasi_sem',
  'prestasi_kelas',
  'prestasi_jenis',
  'prestasi_kategori',
  'prestasi_tingkat',
  'prestasi_grup',
  'prestasi_arsip',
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
      search: params.get('prestasi_q') ?? '',
      academicYearId: params.get('prestasi_ta') ?? '',
      semester: params.get('prestasi_sem') ?? '',
      classId: params.get('prestasi_kelas') ?? '',
      type: params.get('prestasi_jenis') ?? '',
      category: params.get('prestasi_kategori') ?? '',
      level: params.get('prestasi_tingkat') ?? '',
      page: Number.isFinite(page) && page > 0 ? page : 1,
      grouped: params.get('prestasi_grup') === '1',
      archived: params.get('prestasi_arsip') === '1',
    }
  },
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    const setOrDelete = (key: string, value: string) => {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setOrDelete('prestasi_q', view.search)
    setOrDelete('prestasi_ta', view.academicYearId)
    setOrDelete('prestasi_sem', view.semester)
    setOrDelete('prestasi_kelas', view.classId)
    setOrDelete('prestasi_jenis', view.type)
    setOrDelete('prestasi_kategori', view.category)
    setOrDelete('prestasi_tingkat', view.level)
    setOrDelete('prestasi_grup', view.grouped ? '1' : '')
    setOrDelete('prestasi_arsip', view.archived ? '1' : '')
    setOrDelete('pHal', view.page > 1 ? String(view.page) : '')
    return next
  },
  defaults: () => ({
    search: '',
    academicYearId: '',
    semester: '',
    classId: '',
    type: '',
    category: '',
    level: '',
    page: 1,
    grouped: false,
    archived: false,
  }),
}
