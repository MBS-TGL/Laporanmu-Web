import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0134_privacy_asset_stock.sql?raw'

/**
 * Penjaga regresi untuk 0134. Yang diuji adalah isi migrasi, bukan perilaku
 * database: policy SELECT dan trigger stok mudah hilang saat migrasi lain
 * menimpa policy dengan `is_staff()` polos.
 */
describe('migrasi 0134 — privasi BK/UKS', () => {
  it('catatan BK hanya untuk pemegang counseling:read', () => {
    expect(migration).toContain(
      "using (public.is_staff() and public.has_permission('counseling:read'))",
    )
  })

  it('rekam medis dan stok obat hanya untuk pemegang health:read', () => {
    expect(migration).toContain("public.has_permission('health:read')")
    const healthGates = migration.match(/has_permission\('health:read'\)/g) ?? []
    expect(healthGates.length).toBeGreaterThanOrEqual(2)
  })
})

describe('migrasi 0134 — stok peminjaman aset', () => {
  it('mutasi terhubung ke pinjaman', () => {
    expect(migration).toContain('asset_loan_id uuid')
    expect(migration).toContain('inventory_movements_loan_idx')
  })

  it('pinjaman melebihi stok ditolak', () => {
    expect(migration).toContain('validate_asset_loan_stock')
    expect(migration).toContain("raise exception 'Stok % tidak cukup")
  })

  it('pinjam mengurangi stok dan kembali menambah stok', () => {
    expect(migration).toContain('trg_sync_asset_loan_stock')
    expect(migration).toContain("v_kind := 'out'")
    expect(migration).toContain("v_kind := 'in'")
  })

  it('pinjaman lama di-backfill sekali', () => {
    expect(migration).toContain('backfill 0134')
    expect(migration).toContain('m.asset_loan_id = l.id')
  })
})
