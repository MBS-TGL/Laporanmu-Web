import { describe, expect, it } from 'vitest'
import { ASSIGNMENTS_CODEC, ASSIGNMENTS_VIEW_PARAMS } from './assignmentsView'

function parse(query: string) {
  return ASSIGNMENTS_CODEC.parse(new URLSearchParams(query))
}

describe('ASSIGNMENTS_CODEC', () => {
  it('default: tanpa filter', () => {
    expect(parse('')).toEqual({ search: '', positionId: '' })
  })

  it('membaca pencarian dan jabatan', () => {
    expect(parse('tugas_q=ahmad&tugas_pos=p-1')).toEqual({
      search: 'ahmad',
      positionId: 'p-1',
    })
  })

  it('setiap kunci yang ditulis terdaftar sebagai owned param', () => {
    const next = ASSIGNMENTS_CODEC.serialize(
      { search: 'a', positionId: 'p-1' },
      new URLSearchParams(),
    )
    for (const key of next.keys()) {
      expect(ASSIGNMENTS_VIEW_PARAMS).toContain(key)
    }
  })

  it('mempertahankan tab Organisasi yang aktif', () => {
    const next = ASSIGNMENTS_CODEC.serialize(
      { search: '', positionId: 'p-1' },
      new URLSearchParams('tab=penugasan'),
    )
    expect(next.get('tab')).toBe('penugasan')
  })
})
