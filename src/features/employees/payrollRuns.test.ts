import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0137_payroll_runs.sql?raw'
import { DEFAULT_ROLES } from '../../shared/rbac/permissions'

/**
 * Penjaga regresi payroll: periode final harus mengunci item, dan modul
 * izin `payroll` harus tetap setara dengan preset kode.
 */
describe('migrasi 0137 — periode payroll', () => {
  it('satu periode per tanggal mulai', () => {
    expect(migration).toContain('payroll_runs_period_unique')
  })

  it('periode final mengunci komponen gaji', () => {
    expect(migration).toContain('guard_payroll_items')
    expect(migration).toContain('Periode payroll sudah final')
  })

  it('hanya admin/developer yang boleh membuka periode final', () => {
    expect(migration).toContain('guard_payroll_run')
    expect(migration).toContain("not in ('developer', 'admin')")
  })

  it('policy tulis memakai modul payroll, bukan employees', () => {
    expect(migration).toContain("has_permission('payroll:create')")
    expect(migration).toContain("has_permission('payroll:update')")
  })
})

describe('preset payroll', () => {
  it('manager dan bendahara sama-sama boleh menulis payroll', () => {
    for (const role of ['manager', 'treasurer']) {
      const perms = DEFAULT_ROLES[role]
      expect(perms).toContain('payroll:read')
      expect(perms).toContain('payroll:create')
      expect(perms).toContain('payroll:update')
    }
  })

  it('guru tidak mendapat akses payroll', () => {
    expect(DEFAULT_ROLES.teacher).not.toContain('payroll:read')
  })
})
