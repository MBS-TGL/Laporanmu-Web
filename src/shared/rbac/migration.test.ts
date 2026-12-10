import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0120_rbac_enforce.sql?raw'
import rolesMigration from '../../../supabase/migrations/0133_operational_roles.sql?raw'
import { DEFAULT_ROLES, effectiveRolePermissions } from './permissions'

/**
 * Efek samping migrasi: `0120_rbac_enforce.sql` MENANDAI role manager/teacher
 * sebagai "dikonfigurasi" (`role_overrides`), sehingga izin efektif mereka
 * berpindah dari default kode ke baris `role_permissions` di DB. Bila seed SQL
 * menyimpang dari registry, pengguna yang tidak pernah menyentuh tab Peran
 * akan kehilangan izin tanpa ada yang mengubahnya. `0133` melakukan hal yang
 * sama untuk 8 role unit kerja.
 *
 * Sumber kebenaran tetap `MODULE_REGISTRY` / `DEFAULT_ROLES`. Test ini membaca
 * file migrasi apa adanya (regex, bukan parser SQL) karena yang diuji adalah
 * isi daftar, bukan perilaku database.
 */

const OPERATIONAL_ROLES = [
  'treasurer',
  'librarian',
  'gatekeeper',
  'facilities',
  'counselor',
  'warden',
  'admissions',
  'coach',
]

function seedBlock(source: string, role: string): string | null {
  const start = source.indexOf(`select '${role}', p from unnest(array[`)
  if (start === -1) return null
  const end = source.indexOf(']::text[])', start)
  if (end === -1) return null
  return source.slice(start, end)
}

function seedsFrom(source: string, role: string): string[] {
  const block = seedBlock(source, role)
  if (!block) return []
  return [...block.matchAll(/'([a-z_]+:[a-z_]+)'/g)].map((m) => m[1])
}

describe('seed RBAC di migrasi 0120', () => {
  it('seed manager sama persis dengan DEFAULT_ROLES.manager', () => {
    expect(new Set(seedsFrom(migration, 'manager'))).toEqual(new Set(DEFAULT_ROLES.manager))
  })

  it('seed teacher sama persis dengan DEFAULT_ROLES.teacher', () => {
    expect(new Set(seedsFrom(migration, 'teacher'))).toEqual(new Set(DEFAULT_ROLES.teacher))
  })

  it('guru tidak lagi melihat catatan BK dan rekam medis', () => {
    const seeds = seedsFrom(migration, 'teacher')
    expect(seeds).not.toContain('counseling:read')
    expect(seeds).not.toContain('health:read')
  })

  /**
   * developer/admin selalu mendapat semua izin (dikunci di kode dan di
   * `has_permission`). Menandai mereka di `role_overrides` TANPA baris izin
   * membuat `effectiveRolePermissions` mengembalikan [] dan menu mereka
   * kosong. Penanda hanya untuk role yang memang dikonfigurasi eksplisit.
   */
  it('developer & admin TIDAK ditandai di role_overrides', () => {
    const marked = [...migration.matchAll(/role_overrides \(role_key\) values([\s\S]*?)on conflict/g)]
      .map((m) => m[1])
      .join(' ')
    expect(marked).not.toContain("'developer'")
    expect(marked).not.toContain("'admin'")
  })
})

describe('seed RBAC di migrasi 0133', () => {
  for (const role of OPERATIONAL_ROLES) {
    it(`seed ${role} sama persis dengan DEFAULT_ROLES.${role}`, () => {
      expect(new Set(seedsFrom(rolesMigration, role))).toEqual(new Set(DEFAULT_ROLES[role]))
    })
  }

  it('setiap role operasional ditandai dikonfigurasi', () => {
    const marked = [...rolesMigration.matchAll(/role_overrides \(role_key\) values([\s\S]*?)on conflict/g)]
      .map((m) => m[1])
      .join(' ')
    for (const role of OPERATIONAL_ROLES) expect(marked).toContain(`'${role}'`)
  })

  it('setiap role operasional punya nilai enum', () => {
    for (const role of OPERATIONAL_ROLES) {
      expect(rolesMigration).toContain(`add value if not exists '${role}'`)
    }
  })
})

describe('effectiveRolePermissions', () => {
  it('role belum dikonfigurasi memakai default kode', () => {
    expect(effectiveRolePermissions('teacher', [], [])).toEqual(DEFAULT_ROLES.teacher)
  })

  it('role dikonfigurasi kosong berarti NOL izin, bukan kembali ke default', () => {
    expect(effectiveRolePermissions('teacher', [], ['teacher'])).toEqual([])
  })

  it('role dikonfigurasi memakai baris override, bukan default', () => {
    const rows = [{ role_key: 'teacher', permission: 'students:read' }]
    expect(effectiveRolePermissions('teacher', rows, ['teacher'])).toEqual(['students:read'])
  })

  it('override lama tanpa penanda tetap dibaca', () => {
    const rows = [{ role_key: 'manager', permission: 'finance:read' }]
    expect(effectiveRolePermissions('manager', rows, [])).toEqual(['finance:read'])
  })
})
