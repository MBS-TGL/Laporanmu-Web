import { describe, expect, it } from 'vitest'
import { SLOTS_CODEC, SLOTS_VIEW_PARAMS, selectSlots } from './slotsView'
import type { TimeSlot } from './types'

const parse = (query: string) => SLOTS_CODEC.parse(new URLSearchParams(query))

describe('SLOTS_CODEC', () => {
  it('default: tanpa pencarian dan jenis', () => {
    expect(parse('')).toEqual({ search: '', kind: '' })
  })

  it('membaca pencarian dan jenis, mengabaikan nilai asing', () => {
    expect(parse('slot_q=Jam')).toEqual({ search: 'Jam', kind: '' })
    expect(parse('slot_jenis=non-kbm')).toEqual({ search: '', kind: 'non-kbm' })
    expect(parse('slot_jenis=lain')).toEqual({ search: '', kind: '' })
  })

  it('setiap kunci yang ditulis terdaftar sebagai owned param', () => {
    const next = SLOTS_CODEC.serialize({ search: 'x', kind: 'kbm' }, new URLSearchParams())
    for (const key of next.keys()) {
      expect(SLOTS_VIEW_PARAMS).toContain(key)
    }
  })

  it('menyaring slot berdasarkan pencarian dan jenis', () => {
    const slots = [
      { id: '1', name: 'Jam Ke-1', is_break: false },
      { id: '2', name: 'Istirahat', is_break: true },
    ] as TimeSlot[]
    expect(selectSlots(slots, { search: '', kind: '' })).toHaveLength(2)
    expect(selectSlots(slots, { search: '', kind: 'kbm' }).map((s) => s.id)).toEqual(['1'])
    expect(selectSlots(slots, { search: '', kind: 'non-kbm' }).map((s) => s.id)).toEqual(['2'])
    expect(selectSlots(slots, { search: 'istirahat', kind: '' }).map((s) => s.id)).toEqual(['2'])
  })
})
