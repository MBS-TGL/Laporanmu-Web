import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0143_medicine_ledger_reservations.sql?raw'

/** Penjaga: stok obat berubah hanya lewat ledger, reservasi punya alur status. */
describe('migrasi 0143 — ledger obat', () => {
  it('trigger menyinkronkan stok untuk masuk, keluar, dan penyesuaian', () => {
    expect(migration).toContain('apply_medicine_movement')
    expect(migration).toContain("new.kind = 'in'")
    expect(migration).toContain("new.kind = 'out'")
    expect(migration).toContain('stock = new.quantity')
  })

  it('tulis dibatasi izin health', () => {
    expect(migration).toContain("has_permission('health:create')")
  })
})

describe('migrasi 0143 — reservasi buku', () => {
  it('status reservasi lengkap', () => {
    expect(migration).toContain("status in ('waiting', 'ready', 'fulfilled', 'cancelled')")
  })

  it('reservasi mengikuti kontrak arsip: entity + tahun ajaran', () => {
    expect(migration).toContain('book_reservations')
    expect(migration).toContain('guard_year(')
    expect(migration).toContain('entity_scope')
  })

  it('tulis dibatasi izin library', () => {
    expect(migration).toContain("has_permission('library:create')")
    expect(migration).toContain("has_permission('library:update')")
  })
})
