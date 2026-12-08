import { describe, expect, it } from 'vitest'
import { HALAQAH_GROUPS_CODEC, HALAQAH_GROUPS_VIEW_PARAMS } from './halaqahGroupsView'

function parse(query: string) {
  return HALAQAH_GROUPS_CODEC.parse(new URLSearchParams(query))
}

describe('HALAQAH_GROUPS_CODEC', () => {
  it('default: tanpa filter, halaman 1', () => {
    expect(parse('')).toEqual({ search: '', gender: '', page: 1 })
  })

  it('membaca filter lengkap', () => {
    expect(parse('q=nur&kelompok_gender=P&gHal=2')).toEqual({
      search: 'nur',
      gender: 'P',
      page: 2,
    })
  })

  it('gender tak dikenal dibuang', () => {
    expect(parse('kelompok_gender=X').gender).toBe('')
  })

  it('setiap kunci yang ditulis terdaftar sebagai owned param', () => {
    const next = HALAQAH_GROUPS_CODEC.serialize(
      { search: 'a', gender: 'L', page: 3 },
      new URLSearchParams(),
    )
    for (const key of next.keys()) {
      expect(HALAQAH_GROUPS_VIEW_PARAMS).toContain(key)
    }
  })
})
