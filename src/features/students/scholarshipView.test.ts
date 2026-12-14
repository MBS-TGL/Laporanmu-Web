import { describe, expect, it } from 'vitest'
import { SCHOLARSHIPS_CODEC, SCHOLARSHIPS_VIEW_PARAMS } from './scholarshipView'

const parse = (query: string) => SCHOLARSHIPS_CODEC.parse(new URLSearchParams(query))

describe('SCHOLARSHIPS_CODEC', () => {
  it('default: tanpa pencarian', () => {
    expect(parse('').search).toBe('')
  })

  it('membaca pencarian beasiswa', () => {
    expect(parse('beasiswa_q=tahfidz').search).toBe('tahfidz')
  })

  it('tidak memakai kunci `q` milik daftar Santri', () => {
    // Halaman Santri memount beberapa tab sekaligus; kunci `q` yang dipakai
    // bersama membuat pencarian tab lain ikut dipulihkan ke tab ini.
    expect(SCHOLARSHIPS_VIEW_PARAMS).not.toContain('q')
    expect(parse('q=budi').search).toBe('')
  })

  it('menghapus kunci pencarian saat dikosongkan', () => {
    const withSearch = SCHOLARSHIPS_CODEC.serialize(
      { ...SCHOLARSHIPS_CODEC.defaults(), search: 'tahfidz' },
      new URLSearchParams(),
    )
    expect(withSearch.get('beasiswa_q')).toBe('tahfidz')

    const cleared = SCHOLARSHIPS_CODEC.serialize(
      { ...SCHOLARSHIPS_CODEC.defaults(), search: '' },
      withSearch,
    )
    expect(cleared.has('beasiswa_q')).toBe(false)
  })

  it('setiap kunci yang ditulis terdaftar sebagai owned param', () => {
    const next = SCHOLARSHIPS_CODEC.serialize(
      { search: 'a', type: 'internal', page: 2 },
      new URLSearchParams(),
    )
    for (const key of next.keys()) {
      expect(SCHOLARSHIPS_VIEW_PARAMS).toContain(key)
    }
  })
})
