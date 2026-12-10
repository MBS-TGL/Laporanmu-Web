import { describe, expect, it } from 'vitest'
import { OBLIGATIONS_CODEC, OBLIGATIONS_VIEW_PARAMS } from './obligationsView'

function parse(query: string) {
  return OBLIGATIONS_CODEC.parse(new URLSearchParams(query))
}

describe('OBLIGATIONS_CODEC', () => {
  it('default: semua status, tanpa pencarian, halaman 1', () => {
    expect(parse('')).toEqual({ search: '', status: 'semua', page: 1 })
  })

  it('membaca filter lengkap', () => {
    expect(parse('qq=siti&sstatus=kurang&shal=3')).toEqual({
      search: 'siti',
      status: 'kurang',
      page: 3,
    })
  })

  it('menerima filter tunggakan', () => {
    expect(parse('sstatus=tunggakan').status).toBe('tunggakan')
  })

  it('status tak dikenal jatuh ke semua', () => {
    expect(parse('sstatus=warisan').status).toBe('semua')
  })

  it('setiap kunci yang ditulis terdaftar sebagai owned param', () => {
    const next = OBLIGATIONS_CODEC.serialize(
      { search: 'a', status: 'lunas', page: 2 },
      new URLSearchParams(),
    )
    for (const key of next.keys()) {
      expect(OBLIGATIONS_VIEW_PARAMS).toContain(key)
    }
  })
})
