import type { UrlViewCodec } from '../../shared/view/useUrlView'

/** Bentuk filter Bank Soal CBT di URL. */
export interface BankView {
  search: string
  /** kelas-mapel terpilih; kosong = belum memilih (daftar soal tidak dimuat). */
  classSubjectId: string
  page: number
}

export const BANK_VIEW_PARAMS = ['q', 'km', 'hal'] as const

/**
 * Codec filter Bank Soal.
 *
 * `classSubjectId` ikut di URL karena tanpa pilihan itu daftar soal tidak
 * dimuat sama sekali (tombol tambah/impor dinonaktifkan). Menyimpannya di
 * URL membuat tautan ke satu bank soal langsung bisa dipakai.
 */
export const BANK_CODEC: UrlViewCodec<BankView> = {
  parse: (params) => {
    const page = Number(params.get('hal') ?? '1')
    return {
      search: params.get('q') ?? '',
      classSubjectId: params.get('km') ?? '',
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
    setOrDelete('km', view.classSubjectId)
    setOrDelete('hal', view.page > 1 ? String(view.page) : '')
    return next
  },
  defaults: () => ({ search: '', classSubjectId: '', page: 1 }),
}
