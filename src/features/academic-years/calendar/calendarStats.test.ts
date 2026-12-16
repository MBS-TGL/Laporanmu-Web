import { describe, expect, it } from 'vitest'
import { computeCalendarStats } from './calendarStats'

describe('computeCalendarStats', () => {
  it('memisahkan Ahad, libur, ujian, dan hari efektif', () => {
    // 13 Jul 2026 (Senin) sampai 26 Jul 2026 (Ahad) = 14 hari, 2 Ahad.
    const stats = computeCalendarStats(
      { start_date: '2026-07-13', end_date: '2026-07-26' },
      [
        { category: 'libur', start_date: '2026-07-17', end_date: '2026-07-17' },
        { category: 'ujian', start_date: '2026-07-20', end_date: '2026-07-21' },
        { category: 'pondok', start_date: '2026-07-22', end_date: '2026-07-22' },
      ],
    )
    expect(stats.totalDays).toBe(14)
    expect(stats.holidaySundayDays).toBe(3)
    expect(stats.examDays).toBe(2)
    expect(stats.effectiveDays).toBe(9)
  })

  it('impact menang atas kategori', () => {
    const stats = computeCalendarStats(
      { start_date: '2026-07-13', end_date: '2026-07-19' },
      [
        { category: 'umum', impact: 'holiday', start_date: '2026-07-14', end_date: '2026-07-14' },
        { category: 'libur', impact: 'normal', start_date: '2026-07-15', end_date: '2026-07-15' },
        { category: 'umum', impact: 'exam_mode', start_date: '2026-07-16', end_date: '2026-07-16' },
      ],
    )
    expect(stats.totalDays).toBe(7)
    expect(stats.holidaySundayDays).toBe(2)
    expect(stats.examDays).toBe(1)
    expect(stats.effectiveDays).toBe(4)
  })

  it('menghormati jenjang sasaran', () => {
    const events = [
      { category: 'libur' as const, target_level: 'SMP' as const, start_date: '2026-07-14', end_date: '2026-07-14' },
    ]
    const year = { start_date: '2026-07-13', end_date: '2026-07-19' }
    expect(computeCalendarStats(year, events, 'SMP').effectiveDays).toBe(5)
    expect(computeCalendarStats(year, events, 'SMA').effectiveDays).toBe(6)
    expect(computeCalendarStats(year, events, 'ALL').effectiveDays).toBe(5)
  })

  it('tidak menghitung ganda libur yang jatuh pada Ahad', () => {
    const stats = computeCalendarStats(
      { start_date: '2026-07-13', end_date: '2026-07-19' },
      [{ category: 'libur', start_date: '2026-07-19', end_date: '2026-07-19' }],
    )
    expect(stats).toEqual({ totalDays: 7, effectiveDays: 6, examDays: 0, holidaySundayDays: 1 })
  })

  it('mengembalikan nol bila tanggal periode belum diisi', () => {
    expect(computeCalendarStats({ start_date: null, end_date: null }, [])).toEqual({
      totalDays: 0,
      effectiveDays: 0,
      examDays: 0,
      holidaySundayDays: 0,
    })
  })
})
