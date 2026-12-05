import { describe, expect, it } from 'vitest'
import { attendanceDates } from './attendanceDays'

describe('attendanceDates', () => {
  it('memetakan kunci hari ke tanggal pada bulan yang sama', () => {
    const rows = attendanceDates(2026, 11, { '1': 'H', '15': 'S' })
    expect(rows.map((row) => row.date.format('YYYY-MM-DD'))).toEqual([
      '2026-11-01',
      '2026-11-15',
    ])
  })

  it('membuang kunci 31 pada bulan 30 hari tanpa meluber ke bulan berikutnya', () => {
    const rows = attendanceDates(2026, 11, { '30': 'H', '31': 'A' })
    expect(rows).toHaveLength(1)
    expect(rows[0].date.format('YYYY-MM-DD')).toBe('2026-11-30')
    expect(rows[0].status).toBe('H')
  })

  it('menerima 31 pada bulan 31 hari', () => {
    const rows = attendanceDates(2026, 12, { '31': 'H' })
    expect(rows[0].date.format('YYYY-MM-DD')).toBe('2026-12-31')
  })

  it('menangani Februari tahun kabisat', () => {
    const rows = attendanceDates(2028, 2, { '29': 'H', '30': 'A' })
    expect(rows).toHaveLength(1)
    expect(rows[0].date.format('YYYY-MM-DD')).toBe('2028-02-29')
  })

  it('mengabaikan kunci yang bukan angka', () => {
    expect(attendanceDates(2026, 11, { abc: 'H', '5': 'H' })).toHaveLength(1)
  })

  it('mengembalikan kosong untuk days kosong atau null', () => {
    expect(attendanceDates(2026, 11, null)).toEqual([])
    expect(attendanceDates(2026, 11, {})).toEqual([])
  })
})
