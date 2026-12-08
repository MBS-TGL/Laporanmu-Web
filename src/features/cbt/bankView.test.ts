import { describe, expect, it } from 'vitest'
import { BANK_CODEC, BANK_VIEW_PARAMS } from './bankView'

function parse(query: string) {
  return BANK_CODEC.parse(new URLSearchParams(query))
}

describe('BANK_CODEC', () => {
  it('default: tanpa kelas-mapel, halaman 1', () => {
    expect(parse('')).toEqual({ search: '', classSubjectId: '', page: 1 })
  })

  it('membaca kelas-mapel dan pencarian', () => {
    expect(parse('q=integral&km=cs-1&hal=2')).toEqual({
      search: 'integral',
      classSubjectId: 'cs-1',
      page: 2,
    })
  })

  it('halaman tak sah jatuh ke 1', () => {
    expect(parse('hal=nol').page).toBe(1)
  })

  it('setiap kunci yang ditulis terdaftar sebagai owned param', () => {
    const next = BANK_CODEC.serialize(
      { search: 'a', classSubjectId: 'cs-1', page: 2 },
      new URLSearchParams(),
    )
    for (const key of next.keys()) {
      expect(BANK_VIEW_PARAMS).toContain(key)
    }
  })

  it('mempertahankan tab CBT yang aktif', () => {
    // Bank Soal dan Sesi Ujian berbagi route /cbt.
    const next = BANK_CODEC.serialize(
      { search: '', classSubjectId: 'cs-1', page: 1 },
      new URLSearchParams('tab=bank'),
    )
    expect(next.get('tab')).toBe('bank')
    expect(next.get('km')).toBe('cs-1')
  })
})
