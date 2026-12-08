import type { UrlViewCodec } from '../../shared/view/useUrlView'
import type { ReportKind } from './types'

/** Bentuk filter Catatan Poin di URL. */
export interface ReportsView {
  search: string
  ruleId: string
  kind: ReportKind
  /** Rentang tanggal `YYYY-MM-DD`; string kosong = tanpa batas. */
  from: string
  to: string
  page: number
}

/**
 * Kunci sengaja berprefiks `catatan_` (dan halaman `cHal`) karena Aturan Poin
 * hidup di route /discipline yang sama. Tanpa prefiks, filter salah satu tab
 * akan menimpa tab lain — `hal` sudah terbukti bentrok saat tes pertama.
 */
export const REPORTS_VIEW_PARAMS = ['q', 'catatan_rule', 'catatan_tipe', 'dari', 'sampai', 'cHal'] as const

/**
 * Codec filter Catatan Poin.
 *
 * Tanggal disimpan `YYYY-MM-DD` (bukan ISO lengkap): filter hanya butuh hari,
 * dan URL jadi lebih pendek. Nilai tak dikenal jatuh ke default, bukan
 * diteruskan ke query Supabase.
 */
export const REPORTS_CODEC: UrlViewCodec<ReportsView> = {
  parse: (params) => {
    const kind = params.get('catatan_tipe')
    const page = Number(params.get('cHal') ?? '1')
    return {
      search: params.get('q') ?? '',
      ruleId: params.get('catatan_rule') ?? '',
      kind: kind === 'negative' || kind === 'positive' ? kind : '',
      from: params.get('dari') ?? '',
      to: params.get('sampai') ?? '',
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
    setOrDelete('catatan_rule', view.ruleId)
    setOrDelete('catatan_tipe', view.kind)
    setOrDelete('dari', view.from)
    setOrDelete('sampai', view.to)
    setOrDelete('cHal', view.page > 1 ? String(view.page) : '')
    return next
  },
  defaults: () => ({ search: '', ruleId: '', kind: '', from: '', to: '', page: 1 }),
}
