import type { UrlViewCodec } from '../../shared/view/useUrlView'
import type { CounselingCategory, CounselingStatus, CounselingUrgency } from './types'

/** Rentang tanggal sebagai string ISO; `null` = tanpa batas. */
export interface DateRangeValue {
  from: string
  to: string
}

/** Bentuk filter Bimbingan Konseling di URL. */
export interface CounselingView {
  search: string
  category: CounselingCategory | ''
  urgency: CounselingUrgency | ''
  status: CounselingStatus | ''
  from: string
  to: string
}

export const COUNSELING_VIEW_PARAMS = ['q', 'kategori', 'urgensi', 'status', 'dari', 'sampai'] as const

/**
 * Codec filter BK.
 *
 * Kunci sengaja berbeda dari yang sudah dipakai halaman ini untuk deep-link
 * membuka formulir (`new`, `studentId`, `studentName`, `complaint`, `tab`).
 * Kalau filter memakai kunci yang sama, membuka formulir dari halaman lain
 * akan menghapus filter yang sedang aktif.
 *
 * Tanggal disimpan sebagai `YYYY-MM-DD` (bukan ISO lengkap): yang dibutuhkan
 * filter hanya hari, dan URL jadi lebih pendek serta mudah dibaca.
 */
export const COUNSELING_CODEC: UrlViewCodec<CounselingView> = {
  parse: (params) => ({
    search: params.get('q') ?? '',
    category: (params.get('kategori') as CounselingCategory | null) ?? '',
    urgency: (params.get('urgensi') as CounselingUrgency | null) ?? '',
    status: (params.get('status') as CounselingStatus | null) ?? '',
    from: params.get('dari') ?? '',
    to: params.get('sampai') ?? '',
  }),
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    const setOrDelete = (key: string, value: string) => {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setOrDelete('q', view.search)
    setOrDelete('kategori', view.category)
    setOrDelete('urgensi', view.urgency)
    setOrDelete('status', view.status)
    setOrDelete('dari', view.from)
    setOrDelete('sampai', view.to)
    return next
  },
  defaults: () => ({ search: '', category: '', urgency: '', status: '', from: '', to: '' }),
}
