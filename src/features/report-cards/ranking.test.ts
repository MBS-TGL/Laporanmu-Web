import { describe, expect, it } from 'vitest'
import { rankAverages } from './ranking'

describe('rankAverages', () => {
  it('memberi peringkat menurun dari rata-rata tertinggi', () => {
    const ranks = rankAverages([
      { id: 'a', average: 80 },
      { id: 'b', average: 95 },
      { id: 'c', average: 70 },
    ])
    expect([...ranks.entries()]).toEqual([
      ['b', 1],
      ['a', 2],
      ['c', 3],
    ])
  })

  it('nilai sama berbagi peringkat dan peringkat berikutnya melompat', () => {
    const ranks = rankAverages([
      { id: 'a', average: 90 },
      { id: 'b', average: 80 },
      { id: 'c', average: 90 },
      { id: 'd', average: 70 },
    ])
    expect(ranks.get('a')).toBe(1)
    expect(ranks.get('c')).toBe(1)
    expect(ranks.get('b')).toBe(3)
    expect(ranks.get('d')).toBe(4)
  })

  it('santri tanpa rata-rata tidak diberi peringkat', () => {
    const ranks = rankAverages([
      { id: 'a', average: null },
      { id: 'b', average: 85 },
    ])
    expect(ranks.has('a')).toBe(false)
    expect(ranks.get('b')).toBe(1)
  })

  it('daftar kosong menghasilkan peta kosong', () => {
    expect(rankAverages([]).size).toBe(0)
  })
})
