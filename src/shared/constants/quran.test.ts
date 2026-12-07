import { describe, expect, it } from 'vitest'
import { SURAHS, ayatCountOf, surahByNumber, surahOptions } from './quran'

/**
 * Katalog surah dipakai untuk validasi input setoran hafalan. Satu entri salah
 * (nomor dobel, jumlah ayat keliru) membuat guru tidak bisa menyimpan setoran
 * yang sah. Tes ini penjaganya.
 */
describe('katalog surah', () => {
  it('berisi 114 surah dengan nomor 1..114 berurutan tanpa lubang', () => {
    expect(SURAHS).toHaveLength(114)
    const numbers = SURAHS.map((s) => s.number)
    expect(numbers).toEqual(Array.from({ length: 114 }, (_, i) => i + 1))
  })

  it('setiap surah punya nama latin dan arab yang terisi', () => {
    for (const s of SURAHS) {
      expect(s.nameLatin.trim().length, `surah ${s.number}`).toBeGreaterThan(0)
      expect(s.nameArabic.trim().length, `surah ${s.number}`).toBeGreaterThan(0)
    }
  })

  it('jumlah ayat dalam rentang sah (3..286)', () => {
    for (const s of SURAHS) {
      expect(s.ayatCount, `surah ${s.number} ${s.nameLatin}`).toBeGreaterThanOrEqual(3)
      expect(s.ayatCount, `surah ${s.number} ${s.nameLatin}`).toBeLessThanOrEqual(286)
    }
  })

  // Angka jangkar: kalau ini berubah, sumber datanya salah.
  it('jumlah ayat surah-surah jangkar sesuai mushaf', () => {
    expect(ayatCountOf(1)).toBe(7) // Al-Fatihah
    expect(ayatCountOf(2)).toBe(286) // Al-Baqarah
    expect(ayatCountOf(18)).toBe(110) // Al-Kahf
    expect(ayatCountOf(36)).toBe(83) // Yasin
    expect(ayatCountOf(55)).toBe(78) // Ar-Rahman
    expect(ayatCountOf(67)).toBe(30) // Al-Mulk
    expect(ayatCountOf(112)).toBe(4) // Al-Ikhlas
    expect(ayatCountOf(114)).toBe(6) // An-Nas
  })

  it('total ayat seluruh Al-Qur\'an 6236', () => {
    const total = SURAHS.reduce((sum, s) => sum + s.ayatCount, 0)
    expect(total).toBe(6236)
  })

  it('urutan turun 1..114 masing-masing dipakai tepat sekali', () => {
    const orders = SURAHS.map((s) => s.revelationOrder).sort((a, b) => a - b)
    expect(orders).toEqual(Array.from({ length: 114 }, (_, i) => i + 1))
  })

  it('hanya Al-Fatihah yang menghitung basmalah sebagai ayat', () => {
    const withBismillah = SURAHS.filter((s) => s.bismillahIsAyat).map((s) => s.number)
    expect(withBismillah).toEqual([1])
  })

  it('nama latin tidak ada yang kembar', () => {
    const names = SURAHS.map((s) => s.nameLatin.toLowerCase())
    expect(new Set(names).size).toBe(names.length)
  })

  it('surahByNumber dan ayatCountOf aman untuk nilai kosong', () => {
    expect(surahByNumber(null)).toBeUndefined()
    expect(surahByNumber(0)).toBeUndefined()
    expect(surahByNumber(115)).toBeUndefined()
    expect(ayatCountOf(undefined)).toBeUndefined()
  })

  it('surahOptions menyertakan nomor dan jumlah ayat pada label', () => {
    const opts = surahOptions()
    expect(opts).toHaveLength(114)
    expect(opts[1]).toEqual({ value: 2, label: '2 · Al-Baqarah (286 ayat)' })
  })
})
