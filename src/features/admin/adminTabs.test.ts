import { describe, it, expect } from 'vitest'
import {
  ADMIN_GROUPS,
  ADMIN_LEGACY,
  ADMIN_META,
  ALL_TAB_KEYS,
  GROUP_KEYS,
  SUB_KEYS,
  defaultSubOf,
  resolveView,
  visibleGroups,
} from './adminTabs'
import { DEFAULT_ROLES, isValidPermission } from '../../shared/rbac/permissions'

const canAs = (role: string) => {
  const set = new Set(DEFAULT_ROLES[role] ?? [])
  return (perm: string) => set.has(perm)
}

const subKeysOf = (groups: ReturnType<typeof visibleGroups>) =>
  groups.map((g) => ({ key: g.key, subs: g.subs.map((s) => s.key) }))

describe('adminTabs', () => {
  it('mendefinisikan tepat lima tab utama', () => {
    expect(ADMIN_GROUPS).toHaveLength(5)
    expect(GROUP_KEYS).toEqual([
      'overview',
      'users-access',
      'system-automation',
      'data-storage',
      'audit-ai',
    ])
  })

  it('semua key grup & sub unik dan tercakup ALL_TAB_KEYS', () => {
    expect(new Set(GROUP_KEYS).size).toBe(GROUP_KEYS.length)
    expect(new Set(SUB_KEYS).size).toBe(SUB_KEYS.length)
    for (const key of [...GROUP_KEYS, ...SUB_KEYS]) expect(ALL_TAB_KEYS).toContain(key)
  })

  it('setiap sub memakai permission yang terdaftar di registry', () => {
    for (const group of ADMIN_GROUPS) {
      for (const sub of group.subs) expect(isValidPermission(sub.perm)).toBe(true)
    }
  })

  it('setiap sub punya judul & subtitle', () => {
    for (const key of SUB_KEYS) expect(ADMIN_META[key]).toBeDefined()
  })

  it('nilai legacy selalu menunjuk key yang sah', () => {
    for (const to of Object.values(ADMIN_LEGACY)) expect(ALL_TAB_KEYS).toContain(to)
  })

  it('developer melihat kelima grup beserta seluruh sub', () => {
    const groups = visibleGroups(canAs('developer'), true)
    expect(groups.map((g) => g.key)).toEqual(GROUP_KEYS)
    expect(groups.flatMap((g) => g.subs.map((s) => s.key))).toEqual(SUB_KEYS)
  })

  it('manager tanpa admin:* hanya melihat sub media', () => {
    expect(subKeysOf(visibleGroups(canAs('manager'), true))).toEqual([
      { key: 'data-storage', subs: ['media'] },
    ])
  })

  it('flag system.api mematikan sub Integrasi', () => {
    const withFlag = visibleGroups(canAs('developer'), true).flatMap((g) => g.subs.map((s) => s.key))
    const withoutFlag = visibleGroups(canAs('developer'), false).flatMap((g) =>
      g.subs.map((s) => s.key),
    )
    expect(withFlag).toContain('integrations')
    expect(withoutFlag).not.toContain('integrations')
  })

  it('grup tanpa sub tersisa ikut hilang', () => {
    const groups = visibleGroups(canAs('manager'), false)
    expect(groups.every((g) => g.subs.length > 0)).toBe(true)
    expect(groups.map((g) => g.key)).not.toContain('system-automation')
  })

  it('resolveView memetakan sub ke grup pemiliknya', () => {
    const groups = visibleGroups(canAs('developer'), true)
    expect(resolveView('roles', groups)).toEqual({ groupKey: 'users-access', subKey: 'roles' })
    expect(resolveView('database', groups)).toEqual({ groupKey: 'data-storage', subKey: 'database' })
    expect(resolveView('audit', groups)).toEqual({ groupKey: 'audit-ai', subKey: 'audit' })
    expect(resolveView('integrations', groups)).toEqual({
      groupKey: 'system-automation',
      subKey: 'integrations',
    })
  })

  it('resolveView grup jatuh ke sub pertama yang terlihat', () => {
    const groups = visibleGroups(canAs('developer'), true)
    expect(resolveView('data-storage', groups)).toEqual({
      groupKey: 'data-storage',
      subKey: 'database',
    })
    expect(resolveView('users-access', visibleGroups(canAs('manager'), true))).toEqual({
      groupKey: 'data-storage',
      subKey: 'media',
    })
  })

  it('resolveView key tak dikenal atau tak berhak jatuh ke grup pertama', () => {
    const dev = visibleGroups(canAs('developer'), true)
    expect(resolveView('tidak-ada', dev)).toEqual({ groupKey: 'overview', subKey: 'overview' })
    expect(resolveView('roles', visibleGroups(canAs('manager'), true))).toEqual({
      groupKey: 'data-storage',
      subKey: 'media',
    })
  })

  it('defaultSubOf mengembalikan sub pertama grup', () => {
    const groups = visibleGroups(canAs('developer'), true)
    expect(defaultSubOf('users-access', groups)).toBe('users')
    expect(defaultSubOf('data-storage', groups)).toBe('database')
    expect(defaultSubOf('tidak-ada', groups)).toBe('overview')
  })
})
