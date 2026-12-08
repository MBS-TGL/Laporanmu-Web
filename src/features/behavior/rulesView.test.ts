import { describe, expect, it } from 'vitest'
import { RULES_CODEC, RULES_VIEW_PARAMS } from './rulesView'

function parse(query: string) {
  return RULES_CODEC.parse(new URLSearchParams(query))
}

describe('RULES_CODEC', () => {
  it('mengembalikan default saat URL polos', () => {
    expect(parse('')).toEqual({
      search: '',
      category: '',
      kind: '',
      sort: '',
      dir: '',
      page: 1,
    })
  })

  it('membaca filter lengkap dari URL', () => {
    expect(parse('q=terlambat&kategori=Kedisiplinan&tipe=negative&urut=points&arah=desc&hal=3')).toEqual({
      search: 'terlambat',
      category: 'Kedisiplinan',
      kind: 'negative',
      sort: 'points',
      dir: 'desc',
      page: 3,
    })
  })

  it('membuang nilai tak dikenal, bukan meneruskannya ke query', () => {
    // Tautan usang / salah ketik tidak boleh menghasilkan query aneh.
    expect(parse('tipe=warisan&urut=umur&arah=naik&hal=0')).toEqual({
      search: '',
      category: '',
      kind: '',
      sort: '',
      dir: '',
      page: 1,
    })
  })

  it('tidak menulis halaman 1 ke URL agar tautan tetap pendek', () => {
    const next = RULES_CODEC.serialize(
      { search: '', category: '', kind: '', sort: '', dir: '', page: 1 },
      new URLSearchParams(),
    )
    expect(next.get('hal')).toBeNull()
    expect(next.toString()).toBe('')
  })

  it('mempertahankan parameter lain milik halaman (mis. tab)', () => {
    const next = RULES_CODEC.serialize(
      { search: '', category: '', kind: '', sort: '', dir: '', page: 2 },
      new URLSearchParams('tab=aturan'),
    )
    expect(next.get('tab')).toBe('aturan')
    expect(next.get('hal')).toBe('2')
  })

  it('setiap kunci yang ditulis codec terdaftar sebagai owned param', () => {
    // Kalau sebuah kunci ditulis tapi tidak terdaftar, URL dianggap "polos"
    // dan filter tersimpan akan menimpanya saat halaman dibuka.
    const next = RULES_CODEC.serialize(
      { search: 'a', category: 'b', kind: 'negative', sort: 'name', dir: 'asc', page: 2 },
      new URLSearchParams(),
    )
    for (const key of next.keys()) {
      expect(RULES_VIEW_PARAMS).toContain(key)
    }
  })
})
