import { describe, expect, it } from 'vitest'
import { ilikeTerm, sanitizeFilterTerm } from './postgrestFilter'

describe('sanitizeFilterTerm', () => {
  it('membiarkan pencarian biasa apa adanya', () => {
    expect(sanitizeFilterTerm('Ahmad Fauzi')).toBe('Ahmad Fauzi')
  })

  it('koma diganti spasi, bukan dihapus', () => {
    // Kasus nyata: nama gelar "Ahmad, S.Pd" dulu merusak sintaks `.or()`.
    // Diganti spasi agar tetap dua kata, bukan "AhmadS.Pd".
    expect(sanitizeFilterTerm('Ahmad, Siti')).toBe('Ahmad Siti')
  })

  it('tanda kurung dan backslash tidak lolos', () => {
    expect(sanitizeFilterTerm('a(b)c')).toBe('a b c')
    expect(sanitizeFilterTerm('a\\b')).toBe('a b')
  })

  it('kutip ganda tidak lolos', () => {
    expect(sanitizeFilterTerm('a"b')).toBe('a b')
  })

  it('spasi berlebih dirapikan', () => {
    expect(sanitizeFilterTerm('  Ahmad    Fauzi  ')).toBe('Ahmad Fauzi')
  })

  it('wildcard LIKE dibiarkan', () => {
    expect(sanitizeFilterTerm('Ahmad%')).toBe('Ahmad%')
  })

  it('input hanya pemisah menjadi kosong', () => {
    expect(sanitizeFilterTerm(',()\\"')).toBe('')
    expect(sanitizeFilterTerm('   ')).toBe('')
    expect(sanitizeFilterTerm(null)).toBe('')
    expect(sanitizeFilterTerm(undefined)).toBe('')
  })
})

describe('ilikeTerm', () => {
  it('membungkus wildcard untuk pencarian sah', () => {
    expect(ilikeTerm('Ahmad')).toBe('%Ahmad%')
  })

  it('mengembalikan string kosong bila tidak ada isi tersisa', () => {
    // Pemanggil WAJIB melewati `.or()` saat hasilnya kosong; kalau tidak,
    // filter `ilike.%%` cocok ke semua baris.
    expect(ilikeTerm(',')).toBe('')
    expect(ilikeTerm('  ')).toBe('')
  })
})
