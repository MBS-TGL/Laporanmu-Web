import { describe, expect, it } from 'vitest'
import { formatLetterNumber, isValidFormat, periodKey, pickRuleId } from './letterNumber'

const base = { seq: 7, code: 'SKET', unit: 'MBS-TANGGUL', month: 12, year: 2026 }

describe('formatLetterNumber', () => {
  it('merakit format default: urutan 3 digit, kode jenis, unit, bulan Romawi', () => {
    expect(formatLetterNumber('{seq:3}/{code}/{unit}/{roman_month}/{year}', base)).toBe(
      '007/SKET/MBS-TANGGUL/XII/2026',
    )
  })

  it('membedakan Surat Keterangan dan Surat Umum lewat kode jenis', () => {
    const umum = formatLetterNumber('{seq:3}/{code}/{unit}/{year}', { ...base, code: 'SU' })
    const ket = formatLetterNumber('{seq:3}/{code}/{unit}/{year}', { ...base, code: 'SKET' })
    expect(umum).toBe('007/SU/MBS-TANGGUL/2026')
    expect(ket).toBe('007/SKET/MBS-TANGGUL/2026')
    expect(umum).not.toBe(ket)
  })

  it('mendukung {seq} tanpa padding dan {month} dua digit', () => {
    expect(
      formatLetterNumber('{seq}/{code}/{month}/{year}', {
        seq: 12,
        code: 'ST',
        unit: 'X',
        month: 3,
        year: 2026,
      }),
    ).toBe('12/ST/03/2026')
  })

  it('menambah urutan bila format tidak memuatnya (cegah nomor kembar)', () => {
    expect(
      formatLetterNumber('{unit}/{year}', { seq: 4, code: 'X', unit: 'BK', month: 5, year: 2026 }),
    ).toBe('BK/2026-4')
  })

  it('tidak menambah apa pun bila format sudah memuat urutan', () => {
    expect(
      formatLetterNumber('{roman_month}/{unit}/{seq}', {
        seq: 2,
        code: 'X',
        unit: 'X',
        month: 1,
        year: 2026,
      }),
    ).toBe('I/X/2')
  })

  it('menjepit bulan di luar 1..12 tanpa melempar', () => {
    expect(
      formatLetterNumber('{seq}/{roman_month}', { seq: 1, code: '', unit: '', month: 13, year: 2026 }),
    ).toBe('1/XII')
  })
})

describe('isValidFormat', () => {
  it('menolak format kosong dan format tanpa penanda urutan', () => {
    expect(isValidFormat('')).toBe(false)
    expect(isValidFormat('{code}/{unit}/{year}')).toBe(false)
  })

  it('menerima format dengan {seq}', () => {
    expect(isValidFormat('{seq:3}/{code}/{year}')).toBe(true)
    expect(isValidFormat('{roman_month}/{unit}/{seq}')).toBe(true)
  })
})

describe('periodKey', () => {
  const date = new Date(2026, 1, 15) // 15 Feb 2026

  it('memakai tahun untuk reset tahunan', () => {
    expect(periodKey('year', date)).toBe('2026')
  })

  it('memakai tahun-bulan untuk reset bulanan', () => {
    expect(periodKey('month', date)).toBe('2026-02')
  })

  it('memakai kunci tetap untuk reset tidak pernah', () => {
    expect(periodKey('never', date)).toBe('all')
  })
})

describe('pickRuleId', () => {
  const rules = [
    { id: 'a', letter_type: 'umum' as const },
    { id: 'b', letter_type: 'keterangan' as const },
  ]

  it('memilih aturan milik jenis surat yang diminta', () => {
    expect(pickRuleId(rules, 'keterangan')).toBe('b')
    expect(pickRuleId(rules, 'umum')).toBe('a')
  })

  it('mengembalikan undefined bila jenis surat belum punya aturan', () => {
    expect(pickRuleId(rules, 'sertifikat')).toBeUndefined()
    expect(pickRuleId(undefined, 'umum')).toBeUndefined()
  })
})
