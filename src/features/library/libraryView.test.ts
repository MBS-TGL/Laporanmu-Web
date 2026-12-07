import { describe, expect, it } from 'vitest'
import { LIBRARY_CODEC } from './libraryView'

describe('LIBRARY_CODEC', () => {
  it('URL polos berarti tanpa filter, tab Peminjaman default "active"', () => {
    expect(LIBRARY_CODEC.parse(new URLSearchParams(''))).toEqual({
      search: '',
      category: '',
      loanSearch: '',
      loanView: 'active',
    })
  })

  it('membaca pencarian buku, kategori, dan pencarian pinjaman terpisah', () => {
    const view = LIBRARY_CODEC.parse(
      new URLSearchParams('q=fiqih&kategori=agama&qcari=ahmad&pinjam=overdue'),
    )
    expect(view).toEqual({
      search: 'fiqih',
      category: 'agama',
      loanSearch: 'ahmad',
      loanView: 'overdue',
    })
  })

  it('dua pencarian tidak saling menimpa: masing-masing punya kunci sendiri', () => {
    const params = LIBRARY_CODEC.serialize(
      { search: 'buku', category: '', loanSearch: 'santri', loanView: 'active' },
      new URLSearchParams(''),
    )
    expect(params.get('q')).toBe('buku')
    expect(params.get('qcari')).toBe('santri')
  })

  it('loanView default tidak ditulis ke URL', () => {
    const params = LIBRARY_CODEC.serialize(
      { search: '', category: '', loanSearch: '', loanView: 'active' },
      new URLSearchParams(''),
    )
    expect(params.has('pinjam')).toBe(false)
  })

  it('tab aktif tetap ada saat filter ditulis', () => {
    const params = LIBRARY_CODEC.serialize(
      { search: 'x', category: '', loanSearch: '', loanView: 'returned' },
      new URLSearchParams('tab=loans'),
    )
    expect(params.get('tab')).toBe('loans')
  })

  it('round-trip menghasilkan tampilan yang sama', () => {
    const view = {
      search: 'sejarah',
      category: 'umum',
      loanSearch: 'budi',
      loanView: 'returned' as const,
    }
    expect(LIBRARY_CODEC.parse(LIBRARY_CODEC.serialize(view, new URLSearchParams('')))).toEqual(view)
  })
})
