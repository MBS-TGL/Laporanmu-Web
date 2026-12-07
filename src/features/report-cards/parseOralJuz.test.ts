import { describe, expect, it } from 'vitest'
import { parseOralJuzText } from './constants'

/**
 * Migrasi teks lama `extras.hafalan_note` ke capaian juz. Fungsi ini harus
 * konservatif: salah tafsir berarti rapor mencetak juz yang tidak pernah diuji.
 */
describe('parseOralJuzText', () => {
  it('membaca rentang menurun dan menaik', () => {
    expect(parseOralJuzText('Juz 30–25, 1–5')).toEqual([30, 29, 28, 27, 26, 25, 1, 2, 3, 4, 5])
    expect(parseOralJuzText('Juz 1-3')).toEqual([1, 2, 3])
  })

  it('membaca satu juz tanpa rentang', () => {
    expect(parseOralJuzText('Juz 30')).toEqual([30])
    expect(parseOralJuzText('juz 28.')).toEqual([28])
  })

  it('menerima pemisah strip biasa maupun en/em dash', () => {
    expect(parseOralJuzText('Juz 30-29')).toEqual([30, 29])
    expect(parseOralJuzText('Juz 30–29')).toEqual([30, 29])
    expect(parseOralJuzText('Juz 30—29')).toEqual([30, 29])
  })

  it('membaca beberapa rentang sekaligus', () => {
    expect(parseOralJuzText('Juz 30-29, Juz 1-2')).toEqual([30, 29, 1, 2])
  })

  it('teks tanpa kata "juz" tidak dianggap juz', () => {
    expect(parseOralJuzText('Lancar')).toBeNull()
    expect(parseOralJuzText('1 Halaman')).toBeNull()
    expect(parseOralJuzText('Mutqin 30')).toBeNull()
  })

  it('angka di luar 1..30 diabaikan', () => {
    expect(parseOralJuzText('Juz 31')).toBeNull()
    expect(parseOralJuzText('Juz 0')).toBeNull()
  })

  it('kosong atau null = null, bukan daftar kosong', () => {
    expect(parseOralJuzText('')).toBeNull()
    expect(parseOralJuzText(null)).toBeNull()
    expect(parseOralJuzText(undefined)).toBeNull()
  })

  it('tidak menduplikasi juz yang disebut dua kali', () => {
    expect(parseOralJuzText('Juz 30, Juz 30-29')).toEqual([30, 29])
  })

  it('rentang tidak wajar tidak menghasilkan 30 juz', () => {
    // "Juz 1-30" lebih mungkin salah tulis daripada niat menghafal penuh.
    expect(parseOralJuzText('Juz 1-30')).toEqual([1])
  })
})
