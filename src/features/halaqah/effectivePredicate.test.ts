import { describe, expect, it } from 'vitest'
import {
  REPEAT_CAP,
  effectivePredicate,
  hafalanPredicate,
  levelOfGrade,
} from './assessmentPredicate'

/**
 * Aturan "Mengulang" mengubah angka yang tercetak di rapor resmi, jadi setiap
 * batasnya dikunci di sini.
 */
describe('effectivePredicate — aturan Mengulang', () => {
  it('tanpa penanda ulang, predikat apa adanya', () => {
    expect(effectivePredicate(100, { repeated: false, level: 'smp' })).toBe('mumtaz')
    expect(effectivePredicate(100, {})).toBe('mumtaz')
    expect(effectivePredicate(58, { level: 'smp' })).toBe('dhaif')
  })

  it('SMP: mengulang membatasi maksimal Maqbul', () => {
    expect(REPEAT_CAP.smp).toBe('maqbul')
    // 100% (Mumtaz) setelah mengulang turun ke Maqbul.
    expect(effectivePredicate(100, { repeated: true, level: 'smp' })).toBe('maqbul')
    expect(effectivePredicate(92, { repeated: true, level: 'smp' })).toBe('maqbul')
  })

  it('SMA: mengulang membatasi maksimal Jayyid', () => {
    expect(REPEAT_CAP.sma).toBe('jayyid')
    expect(effectivePredicate(100, { repeated: true, level: 'sma' })).toBe('jayyid')
    expect(effectivePredicate(85, { repeated: true, level: 'sma' })).toBe('jayyid')
  })

  it('mengulang TIDAK menaikkan predikat yang sudah di bawah batas', () => {
    // Dha'if (58%) tetap Dha'if walau ditandai mengulang.
    expect(effectivePredicate(58, { repeated: true, level: 'smp' })).toBe('dhaif')
    expect(effectivePredicate(58, { repeated: true, level: 'sma' })).toBe('dhaif')
    // Maqbul (70%) tidak turun maupun naik di SMP.
    expect(effectivePredicate(70, { repeated: true, level: 'smp' })).toBe('maqbul')
  })

  it('level tidak diketahui: aturan tidak diterapkan, bukan ditebak', () => {
    expect(effectivePredicate(100, { repeated: true, level: null })).toBe('mumtaz')
    expect(effectivePredicate(100, { repeated: true })).toBe('mumtaz')
  })

  it('persentase kosong tetap null', () => {
    expect(effectivePredicate(null, { repeated: true, level: 'smp' })).toBeNull()
    expect(effectivePredicate(undefined)).toBeNull()
  })

  it('hasilnya selalu sama dengan predikat mentah bila tidak mengulang', () => {
    for (const percent of [0, 60, 61, 70, 75, 84, 92, 100]) {
      expect(effectivePredicate(percent, { repeated: false, level: 'sma' })).toBe(
        hafalanPredicate(percent),
      )
    }
  })
})

/**
 * Layar penilaian menerima NAMA kelas ("9C Reguler"), bukan grade numerik.
 * Kalau parser ini salah, guru melihat predikat berbeda dari yang tercetak.
 */
describe('levelOfGrade', () => {
  it('membaca grade numerik murni', () => {
    expect(levelOfGrade('7')).toBe('smp')
    expect(levelOfGrade('9')).toBe('smp')
    expect(levelOfGrade('10')).toBe('sma')
    expect(levelOfGrade('12')).toBe('sma')
  })

  it('membaca nama kelas yang diawali angka', () => {
    expect(levelOfGrade('9C Reguler Putra')).toBe('smp')
    expect(levelOfGrade('8A Boarding Putra')).toBe('smp')
    expect(levelOfGrade('10A')).toBe('sma')
    expect(levelOfGrade('11 IPA 2')).toBe('sma')
  })

  it('menolak nilai kosong dan di luar rentang, bukan menebak', () => {
    expect(levelOfGrade(null)).toBeNull()
    expect(levelOfGrade(undefined)).toBeNull()
    expect(levelOfGrade('')).toBeNull()
    expect(levelOfGrade('   ')).toBeNull()
    expect(levelOfGrade('Reguler Putra')).toBeNull()
    expect(levelOfGrade('6')).toBeNull()
    expect(levelOfGrade('13')).toBeNull()
  })
})
