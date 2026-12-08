import { describe, expect, it } from 'vitest'
import { LETTERS_CODEC, LETTERS_VIEW_PARAMS } from './lettersView'

function parse(query: string) {
  return LETTERS_CODEC.parse(new URLSearchParams(query))
}

describe('LETTERS_CODEC', () => {
  it('default: tanpa filter, halaman 1', () => {
    expect(parse('')).toEqual({ search: '', group: '', direction: '', page: 1 })
  })

  it('membaca filter lengkap', () => {
    expect(parse('q=SKET&grup=kedinasan&arah=incoming&hal=2')).toEqual({
      search: 'SKET',
      group: 'kedinasan',
      direction: 'incoming',
      page: 2,
    })
  })

  it('kelompok dan arah tak dikenal dibuang, bukan diteruskan', () => {
    expect(parse('grup=rahasia&arah=kesana')).toEqual({
      search: '',
      group: '',
      direction: '',
      page: 1,
    })
  })

  it('halaman tak sah jatuh ke 1', () => {
    expect(parse('hal=abc').page).toBe(1)
  })

  it('mempertahankan tab Persuratan di route yang sama', () => {
    const next = LETTERS_CODEC.serialize(
      { search: '', group: 'bk', direction: '', page: 1 },
      new URLSearchParams('tab=arsip'),
    )
    expect(next.get('tab')).toBe('arsip')
    expect(next.get('grup')).toBe('bk')
  })

  it('setiap kunci yang ditulis terdaftar sebagai owned param', () => {
    const next = LETTERS_CODEC.serialize(
      { search: 'a', group: 'bk', direction: 'outgoing', page: 3 },
      new URLSearchParams(),
    )
    for (const key of next.keys()) {
      expect(LETTERS_VIEW_PARAMS).toContain(key)
    }
  })
})
