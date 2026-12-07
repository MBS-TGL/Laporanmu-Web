import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }),
})

import { ObligationCards, PaymentCards } from './FinanceCards'
import { SPP_STATUS_META } from '../financeMeta'
import type { SppObligation, SppPayment } from '../types'

afterEach(cleanup)

const payment = (over: Partial<SppPayment> = {}): SppPayment =>
  ({
    id: 'pay1',
    amount: 350000,
    paid_at: '2026-01-05',
    method: 'cash',
    note: null,
    obligation_id: 'o1',
    creator: { name: 'Ust. Ali' },
    obligation: {
      student: { name: 'Ahmad', class: { name: '7A' } },
      component: { name: 'SPP Bulanan' },
      period: '2026-01',
      amount: 350000,
    },
    ...over,
  }) as SppPayment

const obligation = (over: Partial<SppObligation> = {}): SppObligation =>
  ({
    id: 'o1',
    amount: 500000,
    paid: 200000,
    period: '2026-01',
    student_id: 's1',
    student: { name: 'Ahmad', class: { name: '7A' } },
    component: { name: 'SPP Bulanan' },
    ...over,
  }) as SppObligation

describe('PaymentCards', () => {
  it('menampilkan nominal terformat, bukan angka mentah', () => {
    render(
      <PaymentCards
        rows={[payment()]}
        loading={false}
        emptyText="Kosong"
        canDelete={false}
        onReceipt={() => {}}
        onDelete={() => {}}
        deleting={false}
        page={1}
        pageSize={15}
        onPageChange={() => {}}
      />,
    )

    // Rupiah dengan pemisah ribuan, dan bukan "350000" mentah.
    expect(screen.getByText(/350\.000/)).toBeTruthy()
    expect(screen.queryByText('350000')).toBeNull()
    expect(screen.getByText('Ahmad')).toBeTruthy()
  })

  it('aksi hapus tidak muncul tanpa izin', () => {
    render(
      <PaymentCards
        rows={[payment()]}
        loading={false}
        emptyText="Kosong"
        canDelete={false}
        onReceipt={() => {}}
        onDelete={() => {}}
        deleting={false}
        page={1}
        pageSize={15}
        onPageChange={() => {}}
      />,
    )

    expect(screen.queryByLabelText(/Hapus pembayaran/)).toBeNull()
    expect(screen.getByLabelText(/Kwitansi pembayaran/)).toBeTruthy()
  })

  it('kwitansi memanggil handler dengan baris yang benar', () => {
    const onReceipt = vi.fn()
    render(
      <PaymentCards
        rows={[payment()]}
        loading={false}
        emptyText="Kosong"
        canDelete
        onReceipt={onReceipt}
        onDelete={() => {}}
        deleting={false}
        page={1}
        pageSize={15}
        onPageChange={() => {}}
      />,
    )

    fireEvent.click(screen.getByLabelText('Kwitansi pembayaran Ahmad'))
    expect(onReceipt).toHaveBeenCalledWith(expect.objectContaining({ id: 'pay1' }))
  })
})

describe('ObligationCards', () => {
  const noop = () => null as ReactNode

  it('menampilkan sisa, bukan nominal penuh', () => {
    render(
      <ObligationCards
        rows={[obligation()]}
        loading={false}
        emptyText="Kosong"
        remainderOf={(o) => o.amount - (o.paid ?? 0)}
        statusOf={() => 'kurang'}
        actions={noop}
        page={1}
        pageSize={15}
        onPageChange={() => {}}
      />,
    )

    // Sisa 300.000, sementara nominal penuh 500.000 tidak boleh jadi angka utama.
    expect(screen.getByText('sisa')).toBeTruthy()
    expect(screen.getByText(/300\.000/)).toBeTruthy()
  })

  it('menampilkan status dari meta, bukan kode mentah', () => {
    render(
      <ObligationCards
        rows={[obligation()]}
        loading={false}
        emptyText="Kosong"
        remainderOf={(o) => o.amount - (o.paid ?? 0)}
        statusOf={() => 'kurang'}
        actions={noop}
        page={1}
        pageSize={15}
        onPageChange={() => {}}
      />,
    )

    expect(screen.getByText(SPP_STATUS_META.kurang.label)).toBeTruthy()
  })

  it('memakai teks kosong dari pemanggil', () => {
    render(
      <ObligationCards
        rows={[]}
        loading={false}
        emptyText="Tidak ada tunggakan pada filter ini."
        remainderOf={() => 0}
        statusOf={() => 'lunas'}
        actions={noop}
        page={1}
        pageSize={15}
        onPageChange={() => {}}
      />,
    )

    expect(screen.getByText('Tidak ada tunggakan pada filter ini.')).toBeTruthy()
  })
})
