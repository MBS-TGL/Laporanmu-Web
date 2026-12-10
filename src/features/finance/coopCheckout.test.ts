import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0139_coop_checkout.sql?raw'

/** Penjaga: checkout koperasi harus atomik dan memakai izin matriks. */
describe('migrasi 0139 — checkout koperasi', () => {
  it('stok berkurang dan penjualan tercatat di satu fungsi', () => {
    expect(migration).toContain('coop_checkout')
    expect(migration).toContain('stock = stock - p_quantity')
  })

  it('menolak penjualan melebihi stok', () => {
    expect(migration).toContain('Stok % tidak cukup')
  })

  it('bisa memotong tabungan dalam transaksi yang sama', () => {
    expect(migration).toContain('savings_apply_txn')
    expect(migration).toContain("'withdrawal'::public.savings_txn_kind")
  })

  it('izin tabungan tidak lagi memakai nama role keras', () => {
    expect(migration).toContain("has_permission('savings:create')")
    expect(migration).not.toContain("p.role::text in ('developer', 'admin', 'pengurus', 'manager')")
  })
})
