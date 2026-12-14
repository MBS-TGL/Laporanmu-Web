import { describe, expect, it } from 'vitest'
import { ACHIEVEMENTS_CODEC, ACHIEVEMENTS_VIEW_PARAMS } from './achievementsView'

const parse = (query: string) => ACHIEVEMENTS_CODEC.parse(new URLSearchParams(query))

describe('ACHIEVEMENTS_CODEC', () => {
  it('default: tanpa pencarian', () => {
    expect(parse('').search).toBe('')
  })

  it('membaca pencarian prestasi', () => {
    expect(parse('prestasi_q=morse').search).toBe('morse')
  })

  it('tidak memakai kunci `q` milik daftar Santri', () => {
    // Daftar Santri (dan tab Beasiswa sebelum ini) memakai `q`. Tab-tab di
    // halaman Santri tetap termount, jadi kunci yang sama membuat pemulihan
    // filter daftar Santri menulis pencarian Prestasi kembali ke URL:
    // pencarian tidak bisa dihapus.
    expect(ACHIEVEMENTS_VIEW_PARAMS).not.toContain('q')
    expect(parse('q=budi').search).toBe('')
  })

  it('menghapus kunci pencarian saat dikosongkan', () => {
    const withSearch = ACHIEVEMENTS_CODEC.serialize(
      { ...ACHIEVEMENTS_CODEC.defaults(), search: 'morse' },
      new URLSearchParams(),
    )
    expect(withSearch.get('prestasi_q')).toBe('morse')

    const cleared = ACHIEVEMENTS_CODEC.serialize(
      { ...ACHIEVEMENTS_CODEC.defaults(), search: '' },
      withSearch,
    )
    expect(cleared.has('prestasi_q')).toBe(false)
  })

  it('membaca dan menulis filter kategori/tingkat', () => {
    const view = parse('prestasi_kategori=lomba&prestasi_tingkat=nasional')
    expect(view.category).toBe('lomba')
    expect(view.level).toBe('nasional')

    const params = ACHIEVEMENTS_CODEC.serialize(
      { ...ACHIEVEMENTS_CODEC.defaults(), category: 'beasiswa', level: 'provinsi' },
      new URLSearchParams(),
    )
    expect(params.get('prestasi_kategori')).toBe('beasiswa')
    expect(params.get('prestasi_tingkat')).toBe('provinsi')
  })

  it('membaca dan menulis tampilan per lomba', () => {
    expect(parse('').grouped).toBe(false)
    expect(parse('prestasi_grup=1').grouped).toBe(true)
    expect(parse('prestasi_grup=0').grouped).toBe(false)

    const grouped = ACHIEVEMENTS_CODEC.serialize(
      { ...ACHIEVEMENTS_CODEC.defaults(), grouped: true },
      new URLSearchParams(),
    )
    expect(grouped.get('prestasi_grup')).toBe('1')

    const flat = ACHIEVEMENTS_CODEC.serialize(
      { ...ACHIEVEMENTS_CODEC.defaults(), grouped: false },
      grouped,
    )
    expect(flat.has('prestasi_grup')).toBe(false)
  })

  it('membaca dan menulis mode arsip', () => {
    expect(parse('').archived).toBe(false)
    expect(parse('prestasi_arsip=1').archived).toBe(true)
    expect(parse('prestasi_arsip=0').archived).toBe(false)

    const arsip = ACHIEVEMENTS_CODEC.serialize(
      { ...ACHIEVEMENTS_CODEC.defaults(), archived: true },
      new URLSearchParams(),
    )
    expect(arsip.get('prestasi_arsip')).toBe('1')

    const aktif = ACHIEVEMENTS_CODEC.serialize(
      { ...ACHIEVEMENTS_CODEC.defaults(), archived: false },
      arsip,
    )
    expect(aktif.has('prestasi_arsip')).toBe(false)
  })

  it('setiap kunci yang ditulis terdaftar sebagai owned param', () => {
    const next = ACHIEVEMENTS_CODEC.serialize(
      {
        search: 'a',
        academicYearId: 'ta',
        semester: 'Odd',
        classId: 'k',
        type: 'akademik',
        category: 'lomba',
        level: 'kabupaten',
        page: 2,
        grouped: true,
        archived: false,
      },
      new URLSearchParams(),
    )
    for (const key of next.keys()) {
      expect(ACHIEVEMENTS_VIEW_PARAMS).toContain(key)
    }
  })
})
