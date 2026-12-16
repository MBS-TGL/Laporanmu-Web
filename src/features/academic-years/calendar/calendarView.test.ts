import { describe, expect, it } from 'vitest'
import { CALENDAR_CODEC, CALENDAR_VIEW_PARAMS } from './calendarView'

const parse = (query: string) => CALENDAR_CODEC.parse(new URLSearchParams(query))

describe('CALENDAR_CODEC', () => {
  it('default bersih', () => {
    expect(parse('')).toEqual({ search: '', kind: 'all', target: 'ALL', mode: 'list' })
  })

  it('membaca semua filter dan mengabaikan nilai asing', () => {
    expect(
      parse('kalender_q=pts&kalender_jenis=ujian&kalender_jenjang=SMP&kalender_tampilan=calendar'),
    ).toEqual({ search: 'pts', kind: 'ujian', target: 'SMP', mode: 'calendar' })
    expect(parse('kalender_jenis=aneh&kalender_jenjang=aneh&kalender_tampilan=aneh')).toEqual({
      search: '',
      kind: 'all',
      target: 'ALL',
      mode: 'list',
    })
  })

  it('serialize hanya menulis kunci yang terdaftar', () => {
    const next = CALENDAR_CODEC.serialize(
      { search: 'x', kind: 'libur', target: 'SMA', mode: 'calendar' },
      new URLSearchParams(),
    )
    for (const key of next.keys()) expect(CALENDAR_VIEW_PARAMS).toContain(key)
    expect(next.get('kalender_jenjang')).toBe('SMA')
    expect(next.get('kalender_tampilan')).toBe('calendar')
  })
})
