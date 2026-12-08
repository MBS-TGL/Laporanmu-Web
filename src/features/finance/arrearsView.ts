import type { UrlViewCodec } from '../../shared/view/useUrlView'

/** Bentuk filter Tunggakan di URL. */
export interface ArrearsView {
  search: string
  classId: string
  status: 'belum' | 'kurang'
  page: number
}

export const ARREARS_VIEW_PARAMS = ['q', 'kelas', 'status', 'hal'] as const

/**
 * Codec filter Tunggakan SPP. Kunci diberi prefiks `status`/`kelas` supaya
 * tidak bentrok dengan filter tab lain di halaman Keuangan yang sama (semua
 * tab berbagi satu query string).
 *
 * `page` ikut di URL karena daftar ini dipotong di klien tetapi panjangnya
 * bisa ratusan baris; tanpa nomor halaman di URL, tautan selalu mendarat di
 * halaman pertama. `pageSize` sengaja tetap lokal (preferensi perangkat).
 */
export const ARREARS_CODEC: UrlViewCodec<ArrearsView> = {
  parse: (params) => {
    const status = params.get('status')
    const page = Number(params.get('hal') ?? '1')
    return {
      search: params.get('q') ?? '',
      classId: params.get('kelas') ?? '',
      status: status === 'kurang' ? 'kurang' : 'belum',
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
    setOrDelete('kelas', view.classId)
    setOrDelete('status', view.status === 'belum' ? '' : view.status)
    setOrDelete('hal', view.page > 1 ? String(view.page) : '')
    return next
  },
  defaults: () => ({ search: '', classId: '', status: 'belum', page: 1 }),
}
