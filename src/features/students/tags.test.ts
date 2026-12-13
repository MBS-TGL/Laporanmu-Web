import { describe, expect, it } from 'vitest'
import { applyTagChange } from './tags'

describe('applyTagChange', () => {
  it('menambah label tanpa duplikat dan tanpa memutasi daftar lama', () => {
    const current = ['Prestasi', 'Tahfidz']
    const next = applyTagChange(current, ['Tahfidz', 'Beasiswa', 'Beasiswa'], 'add')
    expect(next).toEqual(['Prestasi', 'Tahfidz', 'Beasiswa'])
    expect(current).toEqual(['Prestasi', 'Tahfidz'])
  })

  it('membuang spasi kosong dan label kosong', () => {
    expect(applyTagChange([], ['  Beasiswa  ', '', '   '], 'add')).toEqual(['Beasiswa'])
  })

  it('menghapus hanya label yang diminta', () => {
    expect(applyTagChange(['A', 'B', 'C'], ['B'], 'remove')).toEqual(['A', 'C'])
    expect(applyTagChange(['A', 'B'], ['Z'], 'remove')).toEqual(['A', 'B'])
  })

  it('menormalkan spasi saat menghapus', () => {
    expect(applyTagChange(['Beasiswa'], [' Beasiswa '], 'remove')).toEqual([])
  })
})
