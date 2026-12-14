import { describe, expect, it } from 'vitest'
import {
  computeDiscounts,
  computeObligationDiscount,
  type DiscountObligation,
  type DiscountScholarship,
} from './scholarshipDiscount'

const TODAY = '2026-09-15'

function scholarship(over: Partial<DiscountScholarship> = {}): DiscountScholarship {
  return {
    id: 'b1',
    student_id: 's1',
    name: 'Beasiswa',
    benefit_kind: 'percent',
    discount_target: 'spp',
    amount: 50,
    period_start: '2026-07-01',
    period_end: '2026-12-31',
    status: 'active',
    ...over,
  }
}

function obligation(over: Partial<DiscountObligation> = {}): DiscountObligation {
  return {
    id: 'o1',
    student_id: 's1',
    amount: 1_000_000,
    gross_amount: 1_000_000,
    period: '2026-08',
    due_date: null,
    paid: 0,
    component: { category: 'spp' },
    ...over,
  }
}

describe('computeObligationDiscount', () => {
  it('memotong persentase dari nilai dasar', () => {
    const result = computeObligationDiscount(obligation(), [scholarship()], TODAY)
    expect(result).toMatchObject({ gross: 1_000_000, discount: 500_000, amount: 500_000 })
  })

  it('target spp tidak menyentuh komponen lain', () => {
    const result = computeObligationDiscount(
      obligation({ component: { category: 'building' } }),
      [scholarship()],
      TODAY,
    )
    expect(result.discount).toBe(0)
  })

  it('target semua biaya menyentuh komponen apa pun', () => {
    const result = computeObligationDiscount(
      obligation({ component: { category: 'building' } }),
      [scholarship({ discount_target: 'all' })],
      TODAY,
    )
    expect(result.discount).toBe(500_000)
  })

  it('menghitung diskon hanya pada bulan di dalam periode', () => {
    const s = scholarship({ period_start: '2026-08-01', period_end: '2026-10-31' })
    expect(computeObligationDiscount(obligation({ period: '2026-07' }), [s], TODAY).discount).toBe(0)
    expect(computeObligationDiscount(obligation({ period: '2026-08' }), [s], TODAY).discount).toBe(500_000)
    expect(computeObligationDiscount(obligation({ period: '2026-10' }), [s], TODAY).discount).toBe(500_000)
    expect(computeObligationDiscount(obligation({ period: '2026-11' }), [s], TODAY).discount).toBe(0)
  })

  it('periode tanpa tanggal selesai berlaku terus', () => {
    const s = scholarship({ period_end: null })
    expect(computeObligationDiscount(obligation({ period: '2027-06' }), [s], TODAY).discount).toBe(500_000)
  })

  it('tagihan sekali memakai jatuh tempo atau hari ini', () => {
    const s = scholarship({ period_start: '2026-09-01', period_end: '2026-12-31' })
    const base = { period: '', component: { category: 'spp' as const } }
    expect(
      computeObligationDiscount(obligation({ ...base, due_date: '2026-08-20' }), [s], TODAY).discount,
    ).toBe(0)
    expect(
      computeObligationDiscount(obligation({ ...base, due_date: '2026-10-10' }), [s], TODAY).discount,
    ).toBe(500_000)
    expect(computeObligationDiscount(obligation({ ...base, due_date: null }), [s], TODAY).discount).toBe(
      500_000,
    )
  })

  it('menjumlahkan beberapa beasiswa lalu membatasi 100 persen', () => {
    const result = computeObligationDiscount(
      obligation(),
      [scholarship({ amount: 60 }), scholarship({ id: 'b2', amount: 60 })],
      TODAY,
    )
    expect(result.discount).toBe(1_000_000)
    expect(result.amount).toBe(0)
  })

  it('nominal ditambahkan di atas persentase', () => {
    const result = computeObligationDiscount(
      obligation(),
      [scholarship({ amount: 50 }), scholarship({ id: 'b2', benefit_kind: 'nominal', amount: 200_000 })],
      TODAY,
    )
    expect(result.discount).toBe(700_000)
  })

  it('gratis semua memotong penuh sesuai target', () => {
    expect(
      computeObligationDiscount(obligation(), [scholarship({ benefit_kind: 'full' })], TODAY).amount,
    ).toBe(0)
    expect(
      computeObligationDiscount(
        obligation({ component: { category: 'uniform' } }),
        [scholarship({ benefit_kind: 'full' })],
        TODAY,
      ).discount,
    ).toBe(0)
  })

  it('potongan tidak menurunkan tagihan di bawah yang sudah dibayar', () => {
    const result = computeObligationDiscount(
      obligation({ gross_amount: 500_000, amount: 500_000, paid: 300_000 }),
      [scholarship({ amount: 100 })],
      TODAY,
    )
    expect(result.discount).toBe(200_000)
    expect(result.amount).toBe(300_000)
  })

  it('mengabaikan beasiswa yang sudah berakhir', () => {
    expect(computeObligationDiscount(obligation(), [scholarship({ status: 'ended' })], TODAY).discount).toBe(0)
  })

  it('membulatkan persen ke bawah', () => {
    const result = computeObligationDiscount(
      obligation({ gross_amount: 999, amount: 999 }),
      [scholarship({ amount: 33 })],
      TODAY,
    )
    expect(result.discount).toBe(329)
  })

  it('tanpa beasiswa, nilai tidak berubah', () => {
    const result = computeObligationDiscount(obligation(), [], TODAY)
    expect(result).toMatchObject({ gross: 1_000_000, discount: 0, amount: 1_000_000 })
  })

  it('nominal dipotong pada setiap tagihan yang cocok', () => {
    const result = computeDiscounts(
      [obligation({ id: 'a' }), obligation({ id: 'b' })],
      [scholarship({ benefit_kind: 'nominal', amount: 100_000, discount_target: 'all' })],
      TODAY,
    )
    expect(result.get('a')?.discount).toBe(100_000)
    expect(result.get('b')?.discount).toBe(100_000)
  })
})
