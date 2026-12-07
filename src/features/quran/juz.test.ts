import { describe, expect, it } from 'vitest'
import { juzOfPage, juzRange } from './juz'

/**
 * Rumus `ceil(page/20)` pernah dipakai dan menghasilkan juz 31 untuk halaman
 * 604. Juz Tidak tepat 20 halaman, jadi tabel batas halaman yang dipakai.
 */
describe('juzOfPage', () => {
  it('halaman 1 = juz 1', () => {
    expect(juzOfPage(1)).toBe(1)
  })

  it('tidak pernah melewati 30 meski halaman maksimal 604', () => {
    expect(juzOfPage(604)).toBe(30)
    expect(juzOfPage(999)).toBe(30)
  })

  it('batas juz terjaga di sekitar peralihan', () => {
    expect(juzOfPage(21)).toBe(1)
    expect(juzOfPage(22)).toBe(2)
    expect(juzOfPage(581)).toBe(29)
    expect(juzOfPage(582)).toBe(30)
  })

  it('selalu 1..30 untuk semua halaman 1..604', () => {
    for (let p = 1; p <= 604; p++) {
      const j = juzOfPage(p)
      expect(j, `halaman ${p}`).toBeGreaterThanOrEqual(1)
      expect(j, `halaman ${p}`).toBeLessThanOrEqual(30)
    }
  })

  it('monoton naik: juz tidak pernah turun saat halaman bertambah', () => {
    let prev = 1
    for (let p = 1; p <= 604; p++) {
      const j = juzOfPage(p)
      expect(j, `halaman ${p}`).toBeGreaterThanOrEqual(prev)
      prev = j
    }
  })
})

describe('juzRange', () => {
  it('surah satu juz menampilkan angka tunggal', () => {
    expect(juzRange([1, 1])).toBe('1') // Al-Fatihah
    expect(juzRange([604, 604])).toBe('30') // An-Nas
  })

  it('surah lintas juz menampilkan rentang', () => {
    expect(juzRange([2, 49])).toBe('1–3') // Al-Baqarah
  })

  it('aman untuk data kosong', () => {
    expect(juzRange(undefined)).toBe('1')
    expect(juzRange([])).toBe('1')
  })
})
