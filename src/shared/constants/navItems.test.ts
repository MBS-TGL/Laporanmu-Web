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

  // Regresi: /teaching-load dulu jadi pintu kedua ke /employees?tab=workload,
  // sehingga item bertab bertabrakan dengan item path polos.
  it('item bertab hanya cocok bila ?tab sama', () => {
    const to = '/employees?tab=workload'
    expect(matchesLocation(to, '/employees', '?tab=workload')).toBe(true)
    expect(matchesLocation(to, '/employees', '?tab=archive')).toBe(false)
    expect(matchesLocation(to, '/employees', '')).toBe(false)
  })

  it('item path polos tetap cocok walau ada ?tab', () => {
    expect(matchesLocation('/employees', '/employees', '?tab=workload')).toBe(true)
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

/**
 * Badge yang dipasang di nav wajib punya padanan key di RPC `nav_badges()`
 * (0095). Key yang salah ketik tidak memicu error di runtime — badge hanya
 * diam-diam tidak pernah muncul. Daftar ini penjaga kontrak itu.
 */
const NAV_BADGE_KEYS = new Set([
  'leave_overdue',
  'admissions_new',
  'spp_arrears',
  'library_overdue',
  'counseling_urgent',
  'students_no_class',
  'attendance_missing',
  'maintenance_due',
])

describe('badge navigasi', () => {
  const allItems = [DASHBOARD_ITEM, ...NAV_GROUPS.flatMap((group) => group.items)]

  it('setiap badge merujuk key yang dikembalikan nav_badges()', () => {
    for (const item of allItems) {
      if (!item.badge) continue
      expect(NAV_BADGE_KEYS.has(item.badge), `${item.to} memakai badge tak dikenal: ${item.badge}`).toBe(true)
    }
  })

  it('tidak ada dua item memakai key badge yang sama', () => {
    const keys = allItems.map((item) => item.badge).filter((key): key is string => Boolean(key))
    expect(new Set(keys).size).toBe(keys.length)
  })
})

/**
 * Ikon kembar dalam satu grup membuat item tak bisa dibedakan saat rail ciut
 * (label disembunyikan). Dulu diperiksa manual, jadi lolos begitu sesi lain
 * menambah item. Tes ini penjaganya.
 */
describe('ikon navigasi', () => {
  it.each(NAV_GROUPS.map((group) => [group.label, group] as const))(
    '%s tidak memakai ikon kembar',
    (_label, group) => {
      const names = group.items.map((item) => item.icon.displayName ?? item.icon.name)
      const dupes = names.filter((name, i) => names.indexOf(name) !== i)
      expect([...new Set(dupes)], `ikon kembar di grup ${group.label}`).toEqual([])
    },
  )

  it('ikon grup tidak boleh sama dengan ikon item di grup itu', () => {
    for (const group of NAV_GROUPS) {
      const groupIcon = group.icon.displayName ?? group.icon.name
      const itemIcons = group.items.map((item) => item.icon.displayName ?? item.icon.name)
      expect(itemIcons, `ikon grup ${group.label} dipakai juga oleh itemnya`).not.toContain(groupIcon)
    }
  })
})
