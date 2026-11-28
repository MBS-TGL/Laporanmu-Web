import { describe, expect, it } from 'vitest'
import {
  EMPTY_RECORD_SUMMARY,
  formatBehaviorSummary,
  formatTahfidzSummary,
  monthRange,
  summarizeRecords,
  type BehaviorSummaryRow,
  type TahfidzSummaryRow,
} from './recordSummary'

const FROM = '2026-11-01'
const TO = '2026-11-30'

const behavior = (
  ruleName: string,
  points: number,
  reportedAt = '2026-11-10T08:00:00Z',
  studentId = 's1',
): BehaviorSummaryRow => ({
  student_id: studentId,
  points,
  rule_name: ruleName,
  reported_at: reportedAt,
})

const tahfidz = (
  kind: 'ziyadah' | 'murojaah',
  recordedAt = '2026-11-10',
  studentId = 's1',
): TahfidzSummaryRow => ({ student_id: studentId, kind, recorded_at: recordedAt })

describe('monthRange', () => {
  it('menghasilkan rentang inklusif sesuai panjang bulan', () => {
    expect(monthRange(2026, 11)).toEqual({ from: '2026-11-01', to: '2026-11-30' })
    expect(monthRange(2026, 12)).toEqual({ from: '2026-12-01', to: '2026-12-31' })
  })

  it('menangani Februari kabisat dan non-kabisat', () => {
    expect(monthRange(2026, 2)).toEqual({ from: '2026-02-01', to: '2026-02-28' })
    expect(monthRange(2024, 2)).toEqual({ from: '2024-02-01', to: '2024-02-29' })
  })
})

describe('summarizeRecords', () => {
  it('mengabaikan santri lain', () => {
    const summary = summarizeRecords(
      's1',
      [behavior('Terlambat', -2, undefined, 's2')],
      [tahfidz('ziyadah', undefined, 's2')],
      FROM,
      TO,
    )
    expect(summary.behaviors).toEqual([])
    expect(summary.tahfidzTotal).toBe(0)
  })

  it('mengabaikan tanggal di luar periode', () => {
    const summary = summarizeRecords(
      's1',
      [behavior('Terlambat', -2, '2026-12-01T08:00:00Z')],
      [tahfidz('ziyadah', '2026-12-01')],
      FROM,
      TO,
    )
    expect(summary.behaviors).toEqual([])
    expect(summary.tahfidzTotal).toBe(0)
  })

  it('menghitung batas awal dan akhir bulan sebagai bagian periode', () => {
    const summary = summarizeRecords(
      's1',
      [behavior('Awal', -1, '2026-11-01T00:00:00Z'), behavior('Akhir', -1, '2026-11-30T23:59:59Z')],
      [tahfidz('ziyadah', '2026-11-01'), tahfidz('murojaah', '2026-11-30')],
      FROM,
      TO,
    )
    expect(summary.behaviors).toHaveLength(2)
    expect(summary.tahfidzTotal).toBe(2)
  })

  it('mengelompokkan pelanggaran per aturan dan mengurutkan dari terbanyak', () => {
    const summary = summarizeRecords(
      's1',
      [
        behavior('Terlambat Sholat Fardhu', -2),
        behavior('Tidak Sholat Berjamaah', -3),
        behavior('Terlambat Sholat Fardhu', -2),
        behavior('Terlambat Sholat Fardhu', -2),
      ],
      [],
      FROM,
      TO,
    )
    expect(summary.behaviors[0]).toEqual({
      ruleName: 'Terlambat Sholat Fardhu',
      count: 3,
      points: -6,
    })
    expect(summary.behaviors[1]).toEqual({
      ruleName: 'Tidak Sholat Berjamaah',
      count: 1,
      points: -3,
    })
    expect(summary.behaviorPoints).toBe(-9)
  })

  it('hanya merekap poin negatif; prestasi tidak masuk pelanggaran', () => {
    const summary = summarizeRecords(
      's1',
      [behavior('Hafalan baru', 10), behavior('Terlambat', -2)],
      [],
      FROM,
      TO,
    )
    expect(summary.behaviors).toHaveLength(1)
    expect(summary.behaviorPoints).toBe(-2)
  })

  it('aturan tanpa nama digabung ke "Lainnya"', () => {
    const summary = summarizeRecords(
      's1',
      [
        { student_id: 's1', points: -1, rule_name: null, reported_at: '2026-11-05T00:00:00Z' },
        { student_id: 's1', points: -1, rule_name: '  ', reported_at: '2026-11-06T00:00:00Z' },
      ],
      [],
      FROM,
      TO,
    )
    expect(summary.behaviors).toEqual([{ ruleName: 'Lainnya', count: 2, points: -2 }])
  })

  it('memisahkan ziyadah dan murojaah, lalu menjumlahkannya', () => {
    const summary = summarizeRecords(
      's1',
      [],
      [tahfidz('ziyadah'), tahfidz('ziyadah'), tahfidz('murojaah')],
      FROM,
      TO,
    )
    expect(summary).toMatchObject({ ziyadah: 2, murojaah: 1, tahfidzTotal: 3 })
  })

  it('kosong menghasilkan ringkasan netral', () => {
    expect(summarizeRecords('s1', [], [], FROM, TO)).toEqual(EMPTY_RECORD_SUMMARY)
  })
})

describe('format ringkas', () => {
  it('setoran nol tidak menampilkan teks', () => {
    expect(formatTahfidzSummary(EMPTY_RECORD_SUMMARY)).toBeNull()
  })

  it('menampilkan total beserta rinciannya', () => {
    const summary = summarizeRecords(
      's1',
      [],
      [tahfidz('ziyadah'), tahfidz('ziyadah'), tahfidz('murojaah')],
      FROM,
      TO,
    )
    expect(formatTahfidzSummary(summary)).toBe('3 setoran · 2 ziyadah · 1 murojaah')
  })

  it('pelanggaran nol tidak menampilkan teks', () => {
    expect(formatBehaviorSummary(EMPTY_RECORD_SUMMARY)).toBeNull()
  })

  it('menampilkan jumlah catatan dan total poin', () => {
    const summary = summarizeRecords(
      's1',
      [behavior('Terlambat', -2), behavior('Terlambat', -2), behavior('Alpa', -5)],
      [],
      FROM,
      TO,
    )
    expect(formatBehaviorSummary(summary)).toBe('3 catatan · -9 poin')
  })
})
