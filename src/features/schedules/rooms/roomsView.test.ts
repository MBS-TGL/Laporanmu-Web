import { describe, expect, it } from 'vitest'
import { ROOMS_CODEC, ROOMS_VIEW_PARAMS, selectRooms } from './roomsView'
import type { Room } from './types'

function parse(query: string) {
  return ROOMS_CODEC.parse(new URLSearchParams(query))
}

describe('ROOMS_CODEC', () => {
  it('default: tanpa pencarian dan status', () => {
    expect(parse('')).toEqual({ search: '', status: '' })
  })

  it('membaca pencarian dan status ruang', () => {
    expect(parse('ruang_q=Aula')).toEqual({ search: 'Aula', status: '' })
    expect(parse('ruang_status=inactive')).toEqual({ search: '', status: 'inactive' })
    expect(parse('ruang_status=aneh')).toEqual({ search: '', status: '' })
  })

  it('tidak memakai kunci `q` milik tab Tahun', () => {
    expect(ROOMS_VIEW_PARAMS).not.toContain('q')
  })

  it('setiap kunci yang ditulis terdaftar sebagai owned param', () => {
    const next = ROOMS_CODEC.serialize(
      { search: 'a', status: 'active' },
      new URLSearchParams(),
    )
    for (const key of next.keys()) {
      expect(ROOMS_VIEW_PARAMS).toContain(key)
    }
  })

  it('menyaring ruang berdasarkan pencarian dan status', () => {
    const rooms = [
      { id: '1', name: 'Aula', code: 'AUL', notes: null, is_active: true },
      { id: '2', name: 'Gudang', code: null, notes: 'nonaktif', is_active: false },
    ] as Room[]
    expect(selectRooms(rooms, { search: '', status: '' }).map((r) => r.id)).toEqual(['1', '2'])
    expect(selectRooms(rooms, { search: '', status: 'active' }).map((r) => r.id)).toEqual(['1'])
    expect(selectRooms(rooms, { search: '', status: 'inactive' }).map((r) => r.id)).toEqual(['2'])
    expect(selectRooms(rooms, { search: 'AUL', status: '' }).map((r) => r.id)).toEqual(['1'])
  })
})
