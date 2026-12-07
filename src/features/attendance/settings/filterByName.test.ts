import { describe, expect, it } from 'vitest'
import { filterByName } from './filterByName'

describe('filterByName', () => {
  const rows = [
    { name: 'Kelas X Pagi' },
    { name: 'Kelas XI Pagi' },
    { name: 'Shift Sore' },
  ]

  it('mengembalikan semua baris saat kata kunci kosong', () => {
    expect(filterByName(rows, '')).toHaveLength(3)
    expect(filterByName(rows, '   ')).toHaveLength(3)
  })

  it('menyaring tanpa peduli huruf besar/kecil', () => {
    // "Kelas X" juga substring dari "Kelas XI", jadi pakai kueri yang utuh.
    expect(filterByName(rows, 'kelas x pagi').map((r) => r.name)).toEqual(['Kelas X Pagi'])
    expect(filterByName(rows, 'SORE').map((r) => r.name)).toEqual(['Shift Sore'])
    expect(filterByName(rows, 'pagi')).toHaveLength(2)
  })

  it('mengembalikan kosong bila tidak ada yang cocok', () => {
    expect(filterByName(rows, 'malam')).toHaveLength(0)
  })

  it('toText memperluas kolom yang dicari', () => {
    const points = [
      { name: 'Asrama Bambu Kuning', category: 'dorm' },
      { name: 'Pos Satpam', category: 'gate' },
    ]
    const toText = (p: (typeof points)[number]) => `${p.name} ${p.category}`
    expect(filterByName(points, 'gate', toText).map((p) => p.name)).toEqual(['Pos Satpam'])
  })
})
