import { describe, expect, it } from 'vitest'
import { carryStoredEntries } from './kaih'

describe('carryStoredEntries', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

  it('memuat entri tersimpan agar tidak tertimpa saat menyimpan', () => {
    const stored = { a: 3, b: 1 }
    expect(carryStoredEntries(stored, items)).toEqual({ a: 3, b: 1 })
  })

  it('membuang nilai nol dan negatif', () => {
    expect(carryStoredEntries({ a: 0, b: 2, c: -1 }, items)).toEqual({ b: 2 })
  })

  it('membuang butir yang sudah tidak ada di master', () => {
    expect(carryStoredEntries({ a: 2, lama: 3 }, items)).toEqual({ a: 2 })
  })

  it('aman untuk data kosong atau butir non-numerik', () => {
    expect(carryStoredEntries({}, items)).toEqual({})
    expect(carryStoredEntries({ a: 'x' as unknown as number, b: 2 }, items)).toEqual({ b: 2 })
  })
})
