import { describe, expect, it } from 'vitest'
import { ARREARS_CODEC, ARREARS_VIEW_PARAMS } from './arrearsView'

function parse(query: string) {
  return ARREARS_CODEC.parse(new URLSearchParams(query))
}

describe('ARREARS_CODEC', () => {
  it('default: status belum, tanpa pencarian, halaman 1', () => {
    expect(parse('')).toEqual({ search: '', classId: '', status: 'belum', page: 1 })
  })

  it('membaca filter lengkap', () => {
    expect(parse('q=ahmad&kelas=k-7a&status=kurang&hal=2')).toEqual({
      search: 'ahmad',
      classId: 'k-7a',
      status: 'kurang',
      page: 2,
    })
  })

  it('status tak dikenal jatuh ke belum, halaman tak sah ke 1', () => {
    expect(parse('status=warisan&hal=-3')).toEqual({
      search: '',
      classId: '',
      status: 'belum',
      page: 1,
    })
  })

  it('status belum tidak ditulis ke URL agar tautan pendek', () => {
    const next = ARREARS_CODEC.serialize(
      { search: '', classId: '', status: 'belum', page: 1 },
      new URLSearchParams(),
    )
    expect(next.toString()).toBe('')
  })

  it('mempertahankan tab Keuangan yang sedang aktif', () => {
    // Semua tab Keuangan berbagi satu query string; filter tidak boleh
    // menghapus `tab` milik halaman.
    const next = ARREARS_CODEC.serialize(
      { search: '', classId: '', status: 'kurang', page: 1 },
      new URLSearchParams('tab=tunggakan'),
    )
    expect(next.get('tab')).toBe('tunggakan')
    expect(next.get('status')).toBe('kurang')
  })

  it('setiap kunci yang ditulis terdaftar sebagai owned param', () => {
    const next = ARREARS_CODEC.serialize(
      { search: 'a', classId: 'b', status: 'kurang', page: 2 },
      new URLSearchParams(),
    )
    for (const key of next.keys()) {
      expect(ARREARS_VIEW_PARAMS).toContain(key)
    }
  })
})
