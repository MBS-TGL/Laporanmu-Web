import { describe, expect, it } from 'vitest'
import {
  monthRange,
  obligationStatus,
  orphanedPayments,
  outstandingOf,
  overpaidObligations,
  periodLabel,
  summarizeObligations,
} from './sppUtil'

describe('periodLabel', () => {
  it('menerjemahkan periode bulanan & kosong', () => {
    expect(periodLabel('2026-07')).toBe('Jul 2026')
    expect(periodLabel('2027-01')).toBe('Jan 2027')
    expect(periodLabel('')).toBe('Sekali')
  })

  it('periode tak valid dikembalikan apa adanya', () => {
    expect(periodLabel('x')).toBe('x')
  })
})

describe('monthRange', () => {
  it('rentang dalam satu tahun', () => {
    expect(monthRange('2026-07', '2026-09')).toEqual(['2026-07', '2026-08', '2026-09'])
  })

  it('rentang lintas tahun', () => {
    expect(monthRange('2026-11', '2027-02')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02'])
  })

  it('rentang terbalik / tidak valid → kosong', () => {
    expect(monthRange('2026-09', '2026-07')).toEqual([])
    expect(monthRange('abc', '2026-07')).toEqual([])
  })
})

describe('outstanding & status', () => {
  it('sisa tidak pernah negatif', () => {
    expect(outstandingOf({ amount: 100, paid: 150 })).toBe(0)
    expect(outstandingOf({ amount: 100, paid: 40 })).toBe(60)
  })

  it('status lunas / kurang / belum', () => {
    expect(obligationStatus({ amount: 100, paid: 100 })).toBe('lunas')
    expect(obligationStatus({ amount: 100, paid: 30 })).toBe('kurang')
    expect(obligationStatus({ amount: 100, paid: 0 })).toBe('belum')
  })

  it('tagihan yang tertutup penuh beasiswa dianggap lunas', () => {
    expect(obligationStatus({ amount: 0, paid: 0 })).toBe('lunas')
  })
})

describe('summarizeObligations', () => {
  it('total, terbayar (dibatasi nominal), dan tunggakan', () => {
    const s = summarizeObligations([
      { amount: 100, paid: 100 },
      { amount: 200, paid: 50 },
      { amount: 300, paid: 0 },
    ])
    expect(s.total).toBe(600)
    expect(s.paid).toBe(150)
    expect(s.outstanding).toBe(450)
  })
})

describe('overpaidObligations', () => {
  it('menjumlahkan pembayaran per kewajiban dan hanya mengembalikan kelebihan', () => {
    const rows = overpaidObligations([
      { obligation_id: 'a', amount: 500, obligation: { amount: 1000, student: { name: 'A' }, component: { name: 'SPP' } } },
      { obligation_id: 'a', amount: 700, obligation: { amount: 1000, student: { name: 'A' }, component: { name: 'SPP' } } },
      { obligation_id: 'b', amount: 500, obligation: { amount: 500, student: { name: 'B' }, component: { name: 'SPP' } } },
    ])
    expect(rows).toHaveLength(1)
    expect(rows[0].id).toBe('a')
    expect(rows[0].paid).toBe(1200)
    expect(rows[0].paid - rows[0].amount).toBe(200)
  })

  it('mengabaikan pembayaran tanpa embed kewajiban', () => {
    expect(overpaidObligations([{ obligation_id: 'x', amount: 100 }])).toEqual([])
  })
})

describe('orphanedPayments', () => {
  it('hanya mengembalikan pembayaran pada kewajiban terhapus', () => {
    const rows = orphanedPayments([
      {
        id: 'p1',
        amount: 500,
        paid_at: '2026-07-01',
        obligation: { deleted_at: '2026-07-02', student: { name: 'A' }, component: { name: 'SPP' } },
      },
      {
        id: 'p2',
        amount: 300,
        paid_at: '2026-07-03',
        obligation: { deleted_at: null, student: { name: 'B' }, component: { name: 'SPP' } },
      },
    ])
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ id: 'p1', name: 'A', component: 'SPP', amount: 500 })
  })
})
