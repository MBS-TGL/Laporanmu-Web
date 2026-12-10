import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0147_integrity_guards.sql?raw'

/** Penjaga integritas: stok obat lewat ledger, jadwal ujian tidak bentrok. */
describe('migrasi 0147 — guard stok obat', () => {
  it('perubahan stok langsung ditolak', () => {
    expect(migration).toContain('guard_medicine_stock')
    expect(migration).toContain('Stok obat hanya boleh diubah lewat mutasi stok')
  })

  it('trigger mutasi menandai transaksi agar tidak ditolak', () => {
    expect(migration).toContain("set_config('app.medicine_move', 'on', true)")
    expect(migration).toContain("set_config('app.medicine_move', 'off', true)")
  })
})

describe('migrasi 0147 — bentrok jadwal ujian', () => {
  it('menolak ruang atau pengawas yang sama pada jam beririsan', () => {
    expect(migration).toContain('guard_exam_schedule_conflict')
    expect(migration).toContain('new.start_time < e.end_time')
    expect(migration).toContain('new.end_time > e.start_time')
    expect(migration).toContain('Bentrok dengan')
  })

  it('jadwal yang dihapus tidak dihitung bentrok', () => {
    expect(migration).toContain('e.deleted_at is null')
  })
})
