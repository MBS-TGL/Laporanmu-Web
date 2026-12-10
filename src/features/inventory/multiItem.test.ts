import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0151_procurement_items.sql?raw'

/** Penjaga pengadaan multi-item: anak tabel, backfill, dan penerimaan per baris. */
describe('migrasi 0151 — pengadaan multi-item', () => {
  it('menyimpan daftar barang di tabel anak', () => {
    expect(migration).toContain('procurement_items')
    expect(migration).toContain('request_id  uuid not null references public.procurement_requests')
  })

  it('usulan lama di-backfill dari kolom induk', () => {
    expect(migration).toContain('insert into public.procurement_items')
    expect(migration).toContain('not exists (')
  })

  it('penerimaan membuat satu barang inventaris per baris', () => {
    expect(migration).toContain('for v_item in')
    expect(migration).toContain("values (v_item_id, 'in', v_item.quantity")
    expect(migration).toContain('v_total := v_total + v_item.total')
  })

  it('menolak usulan tanpa barang', () => {
    expect(migration).toContain('Pengadaan tidak punya barang untuk diterima')
  })
})
