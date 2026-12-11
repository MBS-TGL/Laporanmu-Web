import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0153_procurement_partial_receive.sql?raw'

/** Penjaga terima sebagian: barang terpilih, RKAS per barang, status akhir. */
describe('migrasi 0153 — terima pengadaan sebagian', () => {
  it('menandai barang yang sudah diterima', () => {
    expect(migration).toContain('received_at')
    expect(migration).toContain('received_at is null')
  })

  it('menerima barang terpilih saja bila item_ids diberikan', () => {
    expect(migration).toContain('p_item_ids is null or id = any (p_item_ids)')
  })

  it('status purchased hanya bila semua barang diterima', () => {
    expect(migration).toContain("case when v_remaining = 0 then 'purchased' else 'approved' end")
  })

  it('menolak bila tidak ada barang yang bisa diterima', () => {
    expect(migration).toContain('Tidak ada barang yang bisa diterima')
  })

  it('membuang signature lama agar tidak ambigu', () => {
    expect(migration).toContain('drop function if exists public.procurement_receive(uuid)')
  })
})
