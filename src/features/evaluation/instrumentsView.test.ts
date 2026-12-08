import { describe, expect, it } from 'vitest'
import { INSTRUMENTS_CODEC, INSTRUMENTS_VIEW_PARAMS } from './instrumentsView'

function parse(query: string) {
  return INSTRUMENTS_CODEC.parse(new URLSearchParams(query))
}

describe('INSTRUMENTS_CODEC', () => {
  it('default: semua jenis & status, halaman 1', () => {
    expect(parse('')).toEqual({ search: '', kind: 'all', status: 'all', page: 1 })
  })

  it('membaca filter lengkap', () => {
    expect(parse('q=akpd&jenis=akpd&terbit=terbit&hal=2')).toEqual({
      search: 'akpd',
      kind: 'akpd',
      status: 'terbit',
      page: 2,
    })
  })

  it('jenis dan status tak dikenal dibuang', () => {
    expect(parse('jenis=warisan&terbit=entah')).toEqual({
      search: '',
      kind: 'all',
      status: 'all',
      page: 1,
    })
  })

  it('nilai default tidak ditulis ke URL', () => {
    const next = INSTRUMENTS_CODEC.serialize(
      { search: '', kind: 'all', status: 'all', page: 1 },
      new URLSearchParams(),
    )
    expect(next.toString()).toBe('')
  })

  it('setiap kunci yang ditulis terdaftar sebagai owned param', () => {
    const next = INSTRUMENTS_CODEC.serialize(
      { search: 'a', kind: 'mbti', status: 'draft', page: 3 },
      new URLSearchParams(),
    )
    for (const key of next.keys()) {
      expect(INSTRUMENTS_VIEW_PARAMS).toContain(key)
    }
  })

  it('mempertahankan tab Evaluasi yang aktif', () => {
    const next = INSTRUMENTS_CODEC.serialize(
      { search: '', kind: 'all', status: 'draft', page: 1 },
      new URLSearchParams('tab=kelola'),
    )
    expect(next.get('tab')).toBe('kelola')
  })
})
