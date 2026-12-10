import { describe, expect, it } from 'vitest'
import { renderHook } from '@testing-library/react'
import { buildUserColumns } from './UserColumns'
import type { UserColumnsCtx } from './UserColumns'

/**
 * Regresi: `buildUserColumns` pernah memanggil `theme.useToken()` di dalam,
 * sementara pemanggilnya menaruhnya di `useMemo`. Hook jadi jalan kondisional
 * dan React melempar "Should have a queue" saat tab Pengguna dibuka.
 *
 * Tes ini memastikan builder murni: bisa dipanggil di luar komponen tanpa
 * melempar, dan token datang dari argumen.
 */
const TOKEN = {
  colorPrimary: '#4f46e5',
  colorPrimaryBg: '#eef2ff',
  colorText: '#0f172a',
  colorTextSecondary: '#475569',
  colorTextTertiary: '#64748b',
}

function makeCtx(): UserColumnsCtx {
  return {
    token: TOKEN,
    canManage: true,
    myId: 'self',
    editingId: null,
    editName: '',
    editRole: undefined,
    setEditName: () => {},
    setEditRole: () => {},
    setEditingId: () => {},
    setDetailProfile: () => {},
    lastLogins: {},
    roleMetas: [],
    employeeByProfileId: new Map(),
    disp: (email: string) => email,
    saving: false,
    onSave: () => {},
    onResetPassword: () => {},
    onUnlink: () => {},
    onLink: () => {},
  }
}

describe('buildUserColumns', () => {
  it('bisa dipanggil di luar komponen tanpa melempar (tidak memakai hook)', () => {
    expect(() => buildUserColumns(makeCtx())).not.toThrow()
  })

  it('mengembalikan 4 kolom dengan judul yang diharapkan', () => {
    const columns = buildUserColumns(makeCtx())
    expect(columns).toHaveLength(4)
    expect(columns.map((c) => c.title)).toEqual(['Pengguna', 'Role', 'Login Terakhir', 'Aksi'])
  })

  it('aman dipanggil berulang kali seperti dari useMemo', () => {
    const render = () => renderHook(() => buildUserColumns(makeCtx()))
    expect(() => render()).not.toThrow()
    expect(() => render()).not.toThrow()
  })
})
