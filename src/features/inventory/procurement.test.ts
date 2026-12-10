import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0145_procurement_maintenance.sql?raw'

/**
 * Penjaga alur pengadaan: penerimaan harus atomik — barang inventaris dibuat,
 * mutasi masuk dicatat, dan realisasi RKAS bertambah.
 */
describe('migrasi 0142 — pengadaan', () => {
  it('hanya pengadaan yang disetujui bisa diterima', () => {
    expect(migration).toContain("v_req.status <> 'approved'")
    expect(migration).toContain('Pengadaan harus disetujui dulu')
  })

  it('barang baru mulai dari stok 0 lalu masuk lewat mutasi', () => {
    expect(migration).toContain('name, category, quantity, unit, price')
    expect(migration).toContain("values (v_item_id, 'in', v_req.quantity")
  })

  it('realisasi RKAS bertambah otomatis', () => {
    expect(migration).toContain('realized_amount = realized_amount + v_req.total')
  })

  it('tulis dibatasi izin inventory', () => {
    expect(migration).toContain("has_permission('inventory:create')")
    expect(migration).toContain("'inventory:update'")
  })
})

describe('migrasi 0142 — perawatan', () => {
  it('jadwal perawatan punya status dan petugas', () => {
    expect(migration).toContain('asset_maintenance')
    expect(migration).toContain("status in ('scheduled', 'done', 'skipped')")
    expect(migration).toContain('assignee_id')
  })
})
