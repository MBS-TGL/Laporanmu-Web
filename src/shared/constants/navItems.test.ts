import { describe, expect, it } from 'vitest'
import { DASHBOARD_ITEM, NAV_GROUPS, matchesLocation } from './navItems'

describe('matchesLocation', () => {
  it('cocok pada path yang sama', () => {
    expect(matchesLocation('/students', '/students')).toBe(true)
  })

  it('cocok pada turunan path', () => {
    expect(matchesLocation('/students', '/students/archive')).toBe(true)
  })

  it('tidak cocok pada prefix yang mirip', () => {
    expect(matchesLocation('/gate', '/gateway')).toBe(false)
  })

  // Regresi: /teaching-load dulu jadi pintu kedua ke /teachers?tab=workload,
  // sehingga item bertab bertabrakan dengan item path polos.
  it('item bertab hanya cocok bila ?tab sama', () => {
    const to = '/teachers?tab=workload'
    expect(matchesLocation(to, '/teachers', '?tab=workload')).toBe(true)
    expect(matchesLocation(to, '/teachers', '?tab=archive')).toBe(false)
    expect(matchesLocation(to, '/teachers', '')).toBe(false)
  })

  it('item path polos tetap cocok walau ada ?tab', () => {
    expect(matchesLocation('/teachers', '/teachers', '?tab=workload')).toBe(true)
  })
})

describe('menu navigasi', () => {
  const allItems = [DASHBOARD_ITEM, ...NAV_GROUPS.flatMap((group) => group.items)]

  it('setiap item menu punya tujuan yang bukan alias redirect', () => {
    const aliases = new Set([
      '/teaching-load',
      '/point-rules',
      '/point-reports',
      '/tahfidz',
      '/official-letters',
    ])
    for (const item of allItems) {
      expect(aliases.has(item.to.split('?')[0]), `${item.to} masih berupa alias`).toBe(false)
    }
  })

  it('tidak ada dua item dengan path yang sama', () => {
    const paths = allItems.map((item) => item.to)
    expect(new Set(paths).size).toBe(paths.length)
  })
})
