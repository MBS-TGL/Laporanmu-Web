import { describe, expect, it } from 'vitest'
import { moduleOfPath } from './sections'
import { ALL_PERMISSIONS, MODULE_REGISTRY } from './permissions'

describe('moduleOfPath', () => {
  it('memetakan route utama ke modul RBAC', () => {
    expect(moduleOfPath('/students')).toBe('students')
    expect(moduleOfPath('/students/alumni')).toBe('students')
    expect(moduleOfPath('/academic-years?tab=rooms')).toBe('academic_years')
    expect(moduleOfPath('/report-cards/input/abc')).toBe('report_cards')
    expect(moduleOfPath('/leave-permit')).toBe('leave_permit')
    expect(moduleOfPath('/admin?tab=roles')).toBe('admin')
    expect(moduleOfPath('/cocurricular')).toBe('documents')
  })

  it('route tanpa modul mengembalikan null', () => {
    expect(moduleOfPath('/account')).toBeNull()
    expect(moduleOfPath('/')).toBeNull()
    expect(moduleOfPath('/login')).toBeNull()
  })

  it('setiap modul di peta benar-benar ada di MODULE_REGISTRY', () => {
    const known = new Set(MODULE_REGISTRY.map((m) => m.key))
    const routes = [
      '/students', '/employees', '/classes', '/academic-years', '/organization',
      '/subjects', '/inventory', '/schedules', '/curriculum', '/halaqah', '/extracurricular',
      '/library', '/savings', '/dorms', '/gate', '/admissions', '/report-cards',
      '/grades', '/cbt', '/finance', '/instruments', '/worship', '/documents',
      '/cocurricular',
      '/forms', '/school', '/attendance', '/health', '/counseling', '/office',
      '/leave-permit', '/announcements', '/helpdesk', '/admin', '/dashboard', '/tasks',
      '/reports', '/warnings', '/discipline',
    ]
    for (const route of routes) {
      expect(known.has(moduleOfPath(route) as string)).toBe(true)
    }
  })
})

describe('permission registry', () => {
  // `admin` memakai aksi berupa sub-halaman (access/users/roles/...), bukan CRUD.
  // `biometric` sengaja tanpa aksi `create`/`update` (pendaftaran lewat RPC consent).
  const crudExceptions = new Set(['admin'])
  const noFullCrud = new Set(['dashboard', 'tasks', 'reports', 'warning', 'teaching_load', 'forms', 'admin', 'media', 'trash', 'biometric'])

  it('setiap modul CRUD punya aksi read/create/update/delete', () => {
    for (const module of MODULE_REGISTRY) {
      if (crudExceptions.has(module.key)) {
        const keys = module.actions.map((a) => a.key)
        expect(keys).toContain('access')
        continue
      }
      const keys = new Set(module.actions.map((a) => a.key))
      expect(keys.has('read')).toBe(true)
      if (!noFullCrud.has(module.key)) {
        expect(keys.has('create')).toBe(true)
        expect(keys.has('update')).toBe(true)
        expect(keys.has('delete')).toBe(true)
      }
    }
  })

  it('setiap permission berbentuk <module>:<action> dan unik', () => {
    const seen = new Set<string>()
    for (const perm of ALL_PERMISSIONS) {
      expect(perm).toMatch(/^[a-z_]+:[a-z_]+$/)
      expect(seen.has(perm)).toBe(false)
      seen.add(perm)
    }
  })
})
