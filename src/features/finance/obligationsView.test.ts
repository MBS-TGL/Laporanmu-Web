import { describe, expect, it } from 'vitest'
import { OBLIGATIONS_CODEC, OBLIGATIONS_VIEW_PARAMS } from './obligationsView'
import { ARREARS_VIEW_PARAMS } from './arrearsView'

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

  it('tidak bertabrakan dengan filter tab Tunggakan di route yang sama', () => {
    // Kedua tab berbagi route /finance. Kalau kuncinya sama, membuka tab
    // Tagihan akan memakai filter Tunggakan (dan sebaliknya).
    const shared = new Set<string>()
    for (const key of OBLIGATIONS_VIEW_PARAMS) {
      if ((ARREARS_VIEW_PARAMS as readonly string[]).includes(key)) shared.add(key)
    }
    expect([...shared]).toEqual([])
  })
})
