import { describe, expect, it } from 'vitest'
import { toPrintHalaqah } from './halaqah'
import type { HalaqahAssessment } from '../../halaqah/types'

const base = (overrides: Partial<HalaqahAssessment> = {}): HalaqahAssessment => ({
  id: 'a1',
  academic_year_id: 'y1',
  semester: 1,
  group_id: 'g1',
  class_id: 'c1',
  student_id: 's1',
  employee_id: 't1',
  tajwid_total: 5,
  tajwid_correct: 3,
  tajwid_material: 'makharijul huruf sampai sifat huruf',
  adab_comment: null,
  tafhizh_comment: 'Catatan tahfizh',
  tajwid_comment: 'Catatan tajwid',
  tasmi_note: null,
  narrator_name: null,
  finalized_at: null,
  finalized_by: null,
  teacher: { id: 't1', name: 'Ustadzah Khaulah' },
  items: [
    {
      id: 'i1',
      assessment_id: 'a1',
      surah_number: 67,
      ayat_from: 1,
      ayat_to: 30,
      ayat_total: 30,
      ayat_wrong: 2,
      makharijul: 'very_good',
      tajwid_grade: 'good',
      is_repeated: false,
      note: null,
      sort_order: 0,
    },
    {
      id: 'i2',
      assessment_id: 'a1',
      surah_number: 68,
      ayat_from: null,
      ayat_to: null,
      ayat_total: 52,
      ayat_wrong: 0,
      makharijul: 'good',
      tajwid_grade: 'very_good',
      is_repeated: true,
      note: null,
      sort_order: 1,
    },
  ],
  ...overrides,
})

describe('toPrintHalaqah', () => {
  it('tanpa penilaian tidak menghasilkan tabel kosong', () => {
    expect(toPrintHalaqah(null)).toBeNull()
  })

  it('penilaian tanpa surat juga tidak dicetak', () => {
    expect(toPrintHalaqah(base({ items: [] }))).toBeNull()
  })

  it('mengurutkan surat sesuai sort_order dan memberi nomor urut', () => {
    const payload = toPrintHalaqah(base())
    expect(payload?.rows.map((row) => row.no)).toEqual([1, 2])
    expect(payload?.rows[0].surah).toBe('Al-Mulk')
  })

  it('menerjemahkan mutu ke label yang dibaca guru', () => {
    const payload = toPrintHalaqah(base())
    expect(payload?.rows[0].makharijul).toBe('Sangat Baik')
    expect(payload?.rows[0].tajwid).toBe('Baik')
  })

  it('menulis ayat sebagai rentang hanya bila berbeda', () => {
    const payload = toPrintHalaqah(base())
    expect(payload?.rows[0].ayat).toBe('1–30')
    expect(payload?.rows[1].ayat).toBe('52')
  })

  it('menghitung persentase dan predikat per surat', () => {
    const payload = toPrintHalaqah(base())
    expect(payload?.rows[0].hafalan).toBe('93.3%')
    expect(payload?.rows[0].hafalanArabic).toBe('ممتاز')
    expect(payload?.rows[1].hafalan).toBe('100%')
  })

  it('rata-rata dan skor tajwid dihitung dari data yang ada', () => {
    const payload = toPrintHalaqah(base())
    expect(payload?.averagePercent).toBe(96.7)
    expect(payload?.averageLabel).toBe('Mumtaz')
    expect(payload?.tajwidScore).toBe(60)
  })

  it('tajwid tanpa angka tidak mengarang skor', () => {
    const payload = toPrintHalaqah(base({ tajwid_total: null, tajwid_correct: null }))
    expect(payload?.tajwidScore).toBeNull()
  })

  it('membawa catatan dan nama guru apa adanya', () => {
    const payload = toPrintHalaqah(base())
    expect(payload?.tafhizhComment).toBe('Catatan tahfizh')
    expect(payload?.tajwidComment).toBe('Catatan tajwid')
    expect(payload?.teacherName).toBe('Ustadzah Khaulah')
  })
})

/**
 * Aturan "Mengulang" harus benar-benar sampai ke kertas, bukan hanya ada di
 * fungsi predikat. Test ini memeriksa label Arab yang dicetak.
 */
describe('toPrintHalaqah — aturan Mengulang di kertas', () => {
  const withRepeat = (repeated: boolean) =>
    base({
      items: [
        {
          id: 'i1',
          assessment_id: 'a1',
          surah_number: 67,
          ayat_from: 1,
          ayat_to: 30,
          ayat_total: 30,
          ayat_wrong: 0,
          makharijul: 'very_good',
          tajwid_grade: 'very_good',
          is_repeated: repeated,
          note: null,
          sort_order: 0,
        },
      ],
    })

  it('100% tanpa ulang = Mumtaz', () => {
    expect(toPrintHalaqah(withRepeat(false), '7')?.rows[0].hafalanArabic).toBe('ممتاز')
  })

  it('100% dengan ulang di SMP dibatasi Maqbul', () => {
    expect(toPrintHalaqah(withRepeat(true), '7')?.rows[0].hafalanArabic).toBe('مقبول')
    expect(toPrintHalaqah(withRepeat(true), '9')?.rows[0].hafalanArabic).toBe('مقبول')
  })

  it('100% dengan ulang di SMA dibatasi Jayyid', () => {
    expect(toPrintHalaqah(withRepeat(true), '10')?.rows[0].hafalanArabic).toBe('جيد')
    expect(toPrintHalaqah(withRepeat(true), '12')?.rows[0].hafalanArabic).toBe('جيد')
  })

  it('grade kosong: aturan tidak diterapkan, bukan ditebak', () => {
    expect(toPrintHalaqah(withRepeat(true), null)?.rows[0].hafalanArabic).toBe('ممتاز')
    expect(toPrintHalaqah(withRepeat(true), undefined)?.rows[0].hafalanArabic).toBe('ممتاز')
    expect(toPrintHalaqah(withRepeat(true), '')?.rows[0].hafalanArabic).toBe('ممتاز')
  })

  it('grade di luar 7-12 tidak ditebak sebagai SMP atau SMA', () => {
    expect(toPrintHalaqah(withRepeat(true), '6')?.rows[0].hafalanArabic).toBe('ممتاز')
    expect(toPrintHalaqah(withRepeat(true), '13')?.rows[0].hafalanArabic).toBe('ممتاز')
  })

  it('persentase tetap dicetak apa adanya, hanya predikat yang dibatasi', () => {
    const payload = toPrintHalaqah(withRepeat(true), '7')
    expect(payload?.rows[0].hafalan).toBe('100%')
  })
})
