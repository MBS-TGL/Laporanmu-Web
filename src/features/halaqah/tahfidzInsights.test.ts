import { describe, expect, it } from 'vitest'
import {
  summarizeTahfidz,
  topReciters,
  type TahfidzInsightRow,
} from './tahfidzInsights'

const row = (overrides: Partial<TahfidzInsightRow> = {}): TahfidzInsightRow => ({
  student_id: 's1',
  student_name: 'Aisyah',
  class_name: '7A',
  ziyadah: 0,
  murojaah: 0,
  excellent: 0,
  good: 0,
  needs_work: 0,
  unrated: 0,
  verified: 0,
  total: 0,
  last_recorded_at: null,
  target_juz: 0,
  completed_juz: 0,
  has_target: false,
  ...overrides,
})

describe('summarizeTahfidz', () => {
  it('menjumlahkan setoran, kualitas, paraf, dan progres target', () => {
    const summary = summarizeTahfidz([
      row({
        ziyadah: 4,
        murojaah: 2,
        excellent: 3,
        good: 2,
        needs_work: 1,
        verified: 5,
        total: 6,
        has_target: true,
        target_juz: 10,
        completed_juz: 10,
      }),
      row({
        student_id: 's2',
        student_name: 'Bilal',
        ziyadah: 1,
        murojaah: 1,
        good: 1,
        unrated: 1,
        verified: 0,
        total: 2,
        has_target: true,
        target_juz: 30,
        completed_juz: 15,
      }),
    ])

    expect(summary.total).toBe(8)
    expect(summary.ziyadah).toBe(5)
    expect(summary.murojaah).toBe(3)
    expect(summary.verified).toBe(5)
    expect(summary.unverified).toBe(3)
    expect(summary.activeStudents).toBe(2)
    expect(summary.excellent + summary.good + summary.needsWork + summary.unrated).toBe(8)
    expect(summary.targetCount).toBe(2)
    expect(summary.targetAchieved).toBe(1)
    expect(summary.avgTargetProgress).toBe(Math.round((100 + 50) / 2))
  })

  it('mengembalikan nol untuk daftar kosong', () => {
    const summary = summarizeTahfidz([])
    expect(summary.total).toBe(0)
    expect(summary.avgTargetProgress).toBe(0)
  })
})

describe('topReciters', () => {
  it('mengurutkan berdasarkan setoran lalu paraf dan nama', () => {
    const rows = [
      row({ student_name: 'Bilal', total: 5, verified: 2 }),
      row({ student_id: 's2', student_name: 'Aisyah', total: 5, verified: 4 }),
      row({ student_id: 's3', student_name: 'Cici', total: 2, verified: 0 }),
      row({ student_id: 's4', student_name: 'Dodi', total: 0 }),
    ]
    const top = topReciters(rows)
    expect(top.map((r) => r.student_name)).toEqual(['Aisyah', 'Bilal', 'Cici'])
  })
})
