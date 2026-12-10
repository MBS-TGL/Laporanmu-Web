import { describe, expect, it } from 'vitest'
import { groupAuditLogs } from './auditGroups'
import type { AuditLog } from './types'

function log(overrides: Partial<AuditLog> & { id: string }): AuditLog {
  return {
    user_id: 'u1',
    action: 'LOGIN',
    source: 'SECURITY',
    table_name: 'profiles',
    record_id: null,
    old_data: null,
    new_data: null,
    actor_name: 'Muhammad Afrizal',
    actor_role: 'developer',
    ip_address: null,
    user_agent: null,
    url: null,
    created_at: '2026-12-02T22:00:00Z',
    ...overrides,
  }
}

describe('groupAuditLogs', () => {
  it('menggabungkan LOGIN beruntun dari aktor sama jadi satu grup', () => {
    const groups = groupAuditLogs([
      log({ id: '1', created_at: '2026-12-02T22:36:00Z' }),
      log({ id: '2', created_at: '2026-12-02T22:34:00Z' }),
      log({ id: '3', created_at: '2026-12-02T22:22:00Z' }),
    ])
    expect(groups).toHaveLength(1)
    expect(groups[0].count).toBe(3)
    expect(groups[0].collapsed).toBe(true)
    expect(groups[0].latest).toBe('2026-12-02T22:36:00Z')
    expect(groups[0].earliest).toBe('2026-12-02T22:22:00Z')
  })

  it('tidak menggabungkan bila aksinya berbeda', () => {
    const groups = groupAuditLogs([
      log({ id: '1', action: 'LOGIN' }),
      log({ id: '2', action: 'UPDATE' }),
      log({ id: '3', action: 'LOGIN' }),
    ])
    expect(groups).toHaveLength(3)
    expect(groups.every((g) => g.count === 1 && !g.collapsed)).toBe(true)
  })

  it('tidak menggabungkan bila aktornya berbeda', () => {
    const groups = groupAuditLogs([
      log({ id: '1', actor_name: 'A' }),
      log({ id: '2', actor_name: 'B' }),
    ])
    expect(groups).toHaveLength(2)
  })

  it('tidak menggabungkan bila tabelnya berbeda', () => {
    const groups = groupAuditLogs([
      log({ id: '1', table_name: 'students' }),
      log({ id: '2', table_name: 'employees' }),
    ])
    expect(groups).toHaveLength(2)
  })

  it('hanya menggabungkan yang berurutan, bukan yang berselang', () => {
    const groups = groupAuditLogs([
      log({ id: '1', action: 'LOGIN' }),
      log({ id: '2', action: 'SYNC' }),
      log({ id: '3', action: 'LOGIN' }),
    ])
    expect(groups.map((g) => g.action)).toEqual(['LOGIN', 'SYNC', 'LOGIN'])
  })

  it('aktor null jatuh ke "Sistem" dan tetap bisa digabung', () => {
    const groups = groupAuditLogs([
      log({ id: '1', actor_name: null }),
      log({ id: '2', actor_name: null }),
    ])
    expect(groups).toHaveLength(1)
    expect(groups[0].actors).toEqual(['Sistem'])
  })
})
