import { describe, expect, it } from 'vitest'
import { DOC_GROUPS } from '../../features/documents/docTabs'
import { HALAQAH_GROUPS } from '../../features/halaqah/halaqahTabs'

/**
 * Halaman bertab dua tingkat menulis nama grup di `?tab=` ke sub pertamanya.
 * Kalau sebuah key grup sama dengan key sub, nilai `?tab=` jadi ambigu dan
 * tab itu bisa ditulis ulang ke tab lain (pernah terjadi pada tab
 * kokurikuler). Tes ini menjaga grup dan sub tetap dua himpunan terpisah.
 */
describe('dua tingkat tab: grup dan sub tidak boleh bertabrakan', () => {
  it.each([
    ['Dokumen Akademik', DOC_GROUPS],
    ['Halaqah', HALAQAH_GROUPS],
  ] as const)('%s', (_label, groups) => {
    const groupKeys = groups.map((group) => group.key)
    const subKeys = groups.flatMap((group) => group.subs as readonly string[])
    const clash = groupKeys.filter((key) => subKeys.includes(key))
    expect(clash, 'key grup bertabrakan dengan key sub').toEqual([])
  })

  it.each([
    ['Dokumen Akademik', DOC_GROUPS],
    ['Halaqah', HALAQAH_GROUPS],
  ] as const)('%s: tidak ada sub yang dipasang di dua grup', (_label, groups) => {
    const subKeys = groups.flatMap((group) => group.subs as readonly string[])
    expect(new Set(subKeys).size).toBe(subKeys.length)
  })
})
