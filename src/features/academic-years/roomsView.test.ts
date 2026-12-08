import { describe, expect, it } from 'vitest'
import { ROOMS_CODEC, ROOMS_VIEW_PARAMS } from './roomsView'

function parse(query: string) {
  return ROOMS_CODEC.parse(new URLSearchParams(query))
}

describe('ROOMS_CODEC', () => {
  it('default: tanpa pencarian', () => {
    expect(parse('')).toEqual({ search: '' })
  })

  it('membaca pencarian ruang', () => {
    expect(parse('ruang_q=Aula')).toEqual({ search: 'Aula' })
  })

  it('tidak memakai kunci `q` milik tab Tahun', () => {
    // YearsTab memakai `q` untuk pencariannya. Kalau Ruang memakai kunci yang
    // sama, berpindah tab akan membawa pencarian tab lain.
    expect(ROOMS_VIEW_PARAMS).not.toContain('q')
  })

  it('setiap kunci yang ditulis terdaftar sebagai owned param', () => {
    const next = ROOMS_CODEC.serialize({ search: 'a' }, new URLSearchParams())
    for (const key of next.keys()) {
      expect(ROOMS_VIEW_PARAMS).toContain(key)
    }
  })
})
