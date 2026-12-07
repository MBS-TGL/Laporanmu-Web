import type { UrlViewCodec } from '../../shared/view/useUrlView'

export type SavingsStatusFilter = '' | 'active' | 'closed'

/** Bentuk filter Tabungan di URL. */
export interface SavingsView {
  search: string
  status: SavingsStatusFilter
}

export const SAVINGS_VIEW_PARAMS = ['q', 'status'] as const

const STATUS_VALUES: SavingsStatusFilter[] = ['', 'active', 'closed']

function parseStatus(raw: string | null): SavingsStatusFilter {
  if (!raw) return ''
  return (STATUS_VALUES as string[]).includes(raw) ? (raw as SavingsStatusFilter) : ''
}

/**
 * Codec filter rekening tabungan.
 *
 * Kedua filter dulu `useState`, jadi refresh mengosongkan pencarian dan status
 * padahal kepala bagian keuangan sering kembali ke daftar yang sama.
 * Nilai default ditulis sebagai ketiadaan parameter supaya URL polos tetap
 * berarti "semua rekening".
 */
export const SAVINGS_CODEC: UrlViewCodec<SavingsView> = {
  parse: (params) => ({
    search: params.get('q') ?? '',
    status: parseStatus(params.get('status')),
  }),
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    if (view.search) next.set('q', view.search)
    else next.delete('q')
    if (view.status) next.set('status', view.status)
    else next.delete('status')
    return next
  },
  defaults: () => ({ search: '', status: '' }),
}
