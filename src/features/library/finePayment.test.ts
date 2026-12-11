import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0154_library_fine_payment.sql?raw'

/** Penjaga loop uang denda: bayar tunai/tabungan dan stok tabungan terpotong. */
describe('migrasi 0154 — pembayaran denda perpustakaan', () => {
  it('menyimpan waktu dan metode pembayaran', () => {
    expect(migration).toContain('fine_paid_at')
    expect(migration).toContain("fine_method in ('savings', 'cash')")
  })

  it('metode tabungan memotong saldo dan mencatat transaksi', () => {
    expect(migration).toContain('insert into public.savings_transactions')
    expect(migration).toContain("'Denda perpustakaan: '")
    expect(migration).toContain('balance = v_after')
  })

  it('menolak saldo kurang dan denda ganda', () => {
    expect(migration).toContain('Saldo tabungan tidak cukup')
    expect(migration).toContain('Denda sudah lunas')
  })

  it('dibatasi izin library', () => {
    expect(migration).toContain("has_permission('library:update')")
  })
})
