import type { UrlViewCodec } from '../../shared/view/useUrlView'
import type { LoanView } from './types'

/** Bentuk filter Perpustakaan di URL. */
export interface LibraryView {
  search: string
  category: string
  /** Pencarian tab Peminjaman; `search` dipakai tab Buku. */
  loanSearch: string
  /** Hanya dipakai tab Peminjaman. */
  loanView: LoanView
}

export const LIBRARY_VIEW_PARAMS = ['q', 'kategori', 'qcari', 'pinjam'] as const

export const LOAN_VIEW_VALUES: LoanView[] = ['', 'active', 'overdue', 'returned']

function parseLoanView(raw: string | null): LoanView {
  // Parameter tidak ada berarti default 'active'. String kosong yang terlanjur
  // tertulis juga diperlakukan sama, bukan disimpan sebagai status kosong:
  // tab Peminjaman tidak punya mode "tanpa status".
  if (!raw) return 'active'
  return (LOAN_VIEW_VALUES as string[]).includes(raw) ? (raw as LoanView) : 'active'
}

/**
 * Codec filter Perpustakaan.
 *
 * Satu codec untuk dua tab: pencarian dan kategori dipakai tab Buku, dan
 * `pinjam` dipakai tab Peminjaman. Nilai default (pencarian kosong, kategori
 * kosong, `active`) tidak ditulis ke URL supaya URL polos tetap berarti
 * "tanpa filter" dan tautan yang dibagikan tidak membawa sampah.
 */
export const LIBRARY_CODEC: UrlViewCodec<LibraryView> = {
  parse: (params) => ({
    search: params.get('q') ?? '',
    category: params.get('kategori') ?? '',
    loanSearch: params.get('qcari') ?? '',
    loanView: parseLoanView(params.get('pinjam')),
  }),
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    const setOrDelete = (key: string, value: string) => {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setOrDelete('q', view.search)
    setOrDelete('kategori', view.category)
    setOrDelete('qcari', view.loanSearch)
    // 'active' adalah default: ditulis sebagai ketiadaan parameter.
    if (view.loanView && view.loanView !== 'active') next.set('pinjam', view.loanView)
    else next.delete('pinjam')
    return next
  },
  defaults: () => ({ search: '', category: '', loanSearch: '', loanView: 'active' }),
}
