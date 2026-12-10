import { describe, it, expect } from 'vitest'
import dayjs from 'dayjs'
import { buildBookGrid, computeBookStats, describeRecord } from './bookGrid'
import type { TahfidzRecord } from './types'

const MOCK_RECORDS: TahfidzRecord[] = [
  {
    id: '1',
    student_id: 's1',
    recorded_at: '2026-11-01',
    kind: 'ziyadah',
    surah: 'Al-Baqarah',
    surah_number: 2,
    from_ayat: 1,
    to_ayat: 5,
    note: 'Lancar',
    employee_id: 't1',
    quality: 'excellent',
    deleted_at: null
  },
  {
    id: '2',
    student_id: 's1',
    recorded_at: '2026-11-01',
    kind: 'murojaah',
    surah: 'An-Naba',
    surah_number: 78,
    from_ayat: 1,
    to_ayat: 10,
    employee_id: 't1',
    quality: 'good',
    verified_at: '2026-11-01T10:00:00Z',
    verified_by_employee: 't1',
    verifier: { id: 't1', name: 'Ust. Ahmad' },
    deleted_at: null,
    note: null
  },
  {
    id: '3',
    student_id: 's1',
    recorded_at: '2026-11-02',
    kind: 'ziyadah',
    surah: 'Al-Baqarah',
    surah_number: 2,
    from_ayat: 6,
    to_ayat: 10,
    employee_id: 't1',
    quality: 'excellent',
    deleted_at: null,
    note: null
  }
]

describe('bookGrid logic', () => {
  it('describeRecord formats surah and ayat correctly', () => {
    expect(describeRecord(MOCK_RECORDS[0])).toBe('Al-Baqarah 1-5')
    expect(describeRecord({ ...MOCK_RECORDS[0], to_ayat: null })).toBe('Al-Baqarah 1')
    expect(describeRecord({ ...MOCK_RECORDS[0], from_ayat: null, to_ayat: null })).toBe('Al-Baqarah')
  })

  it('buildBookGrid groups records by date and student', () => {
    const grid = buildBookGrid(MOCK_RECORDS)
    const s1 = grid.get('s1')
    expect(s1).toBeDefined()
    
    const day1 = s1?.get('2026-11-01')
    expect(day1?.ziyadah).toEqual(['Al-Baqarah 1-5'])
    expect(day1?.murojaah).toEqual(['An-Naba 1-10'])
    expect(day1?.ids).toHaveLength(2)
    // Satu verified, satu tidak -> verified false
    expect(day1?.verified).toBe(false)
    expect(day1?.pendingIds).toEqual(['1'])
    expect(day1?.verifierNames).toEqual(['Ust. Ahmad'])

    const day2 = s1?.get('2026-11-02')
    expect(day2?.verified).toBe(false)
    expect(day2?.pendingIds).toEqual(['3'])
  })

  it('computeBookStats calculates counts accurately', () => {
    const grid = buildBookGrid(MOCK_RECORDS)
    const period = dayjs('2026-11-01')
    
    // Manual construction of BookDay for test
    const days = [
      { key: 1, day: 1, date: period, cell: grid.get('s1')!.get('2026-11-01')!, isToday: false, isFuture: false },
      { key: 2, day: 2, date: period.add(1, 'day'), cell: grid.get('s1')!.get('2026-11-02')!, isToday: false, isFuture: false },
      { key: 3, day: 3, date: period.add(2, 'day'), cell: { ziyadah: [], murojaah: [], ziyadahNote: [], murojaahNote: [], ids: [], pendingIds: [], verified: false, verifierNames: [] }, isToday: false, isFuture: false }
    ]

    const stats = computeBookStats(days)
    expect(stats.days).toBe(2)
    expect(stats.ziyadah).toBe(2)
    expect(stats.murojaah).toBe(1)
    expect(stats.verifiedDays).toBe(0) // Karena kedua hari punya pendingIds
    expect(stats.pendingDays).toBe(2)
  })

  it('computeBookStats counts day as verified only if all records verified', () => {
    const records: TahfidzRecord[] = [
      { ...MOCK_RECORDS[1], id: '10' },
      { ...MOCK_RECORDS[1], id: '11', verifier: { id: 't2', name: 'Ustz. Sarah' }, note: null }
    ]
    const grid = buildBookGrid(records)
    const days = [
      { key: 1, day: 1, date: dayjs('2026-11-01'), cell: grid.get('s1')!.get('2026-11-01')!, isToday: false, isFuture: false }
    ]
    const stats = computeBookStats(days)
    expect(stats.verifiedDays).toBe(1)
    expect(grid.get('s1')!.get('2026-11-01')!.verifierNames).toEqual(['Ust. Ahmad', 'Ustz. Sarah'])
  })
})
