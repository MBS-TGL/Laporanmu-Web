import { describe, expect, it } from 'vitest'
import {
  activityMarksEqual,
  cycleActivityMark,
  nextActivityStatus,
  normalizeActivityMarks,
  setActivityMark,
  summarizeActivityMarks,
} from './marks'
import type { StudentActivityMarks } from './types'

describe('student daily activity marks', () => {
  it('bersiklus kosong -> H -> U -> A -> kosong', () => {
    expect(nextActivityStatus('')).toBe('H')
    expect(nextActivityStatus('H')).toBe('U')
    expect(nextActivityStatus('U')).toBe('A')
    expect(nextActivityStatus('A')).toBe('')
  })

  it('cycleActivityMark menghapus key saat kembali kosong', () => {
    let marks: StudentActivityMarks = {}
    marks = cycleActivityMark(marks, 'subuh')
    expect(marks).toEqual({ subuh: 'H' })
    marks = cycleActivityMark(marks, 'subuh')
    expect(marks).toEqual({ subuh: 'U' })
    marks = cycleActivityMark(marks, 'subuh')
    expect(marks).toEqual({ subuh: 'A' })
    marks = cycleActivityMark(marks, 'subuh')
    expect(marks).toEqual({})
    expect('subuh' in marks).toBe(false)
  })

  it('setActivityMark dengan status kosong menghapus kegiatan', () => {
    expect(setActivityMark({ subuh: 'H', tahajjud: 'A' }, 'subuh', '')).toEqual({ tahajjud: 'A' })
  })

  it('normalizeActivityMarks membuang key dan status yang tidak dikenal', () => {
    expect(
      normalizeActivityMarks({
        subuh: 'H',
        dzuhur: 'Z',
        morning_duty: 'A',
        kegiatan_aneh: 'H',
        tahajjud: 1,
        evening_duty: '',
      }),
    ).toEqual({ subuh: 'H', morning_duty: 'A' })
  })

  it('normalizeActivityMarks aman untuk nilai bukan objek', () => {
    expect(normalizeActivityMarks(null)).toEqual({})
    expect(normalizeActivityMarks('H')).toEqual({})
    expect(normalizeActivityMarks(['H'])).toEqual({})
  })

  it('summarizeActivityMarks menghitung kegiatan terisi dan tiap status', () => {
    const summary = summarizeActivityMarks({
      subuh: 'H',
      dzuhur: 'H',
      ashar: 'U',
      maghrib: 'A',
      isya: 'H',
      morning_duty: 'U',
    })
    expect(summary).toEqual({ filled: 6, H: 3, U: 2, A: 1 })
  })

  it('activityMarksEqual mengabaikan perbedaan undefined dan key tidak ada', () => {
    expect(activityMarksEqual({ subuh: 'H' }, { subuh: 'H' })).toBe(true)
    expect(activityMarksEqual({ subuh: 'H' }, { subuh: 'A' })).toBe(false)
    expect(activityMarksEqual({}, { subuh: 'H' })).toBe(false)
    expect(activityMarksEqual({ morning_duty: 'H' }, { morning_duty: 'H', tahajjud: undefined })).toBe(true)
  })
})
