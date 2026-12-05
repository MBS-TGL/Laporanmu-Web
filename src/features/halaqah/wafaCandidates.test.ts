import { describe, expect, it } from 'vitest'
import { findWafaCandidates } from './wafaCandidates'
import type { HalaqahMember } from './types'

function member(wafaLevel: string | null | undefined, role?: string): HalaqahMember {
  return {
    id: 'm1',
    role,
    students: { wafa_level: wafaLevel },
  } as unknown as HalaqahMember
}

describe('findWafaCandidates', () => {
  it('memilih anggota bergelar Gharib yang belum berperan Munaqosyah', () => {
    const result = findWafaCandidates([member('gharib'), member('gharib', 'mudabbir')])
    expect(result).toHaveLength(2)
  })

  it('melewati santri yang tingkat Wafanya di bawah Gharib', () => {
    expect(findWafaCandidates([member('wafa_5'), member(null), member(undefined)])).toEqual([])
  })

  it('melewati anggota yang sudah menjadi Munaqosyah', () => {
    expect(findWafaCandidates([member('gharib', 'munaqosyah')])).toEqual([])
  })
})
