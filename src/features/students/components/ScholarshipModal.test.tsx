import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ScholarshipModal } from './ScholarshipModal'
import type { Scholarship } from '../scholarship'

afterEach(cleanup)

// antd Grid/DatePicker membaca matchMedia; Select membaca ResizeObserver.
// `matches: true` menahan modal di mode desktop (Modal, bukan bottom sheet)
// supaya ringkasan dua kolom ikut dirender.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: true,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
})

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver

const editing: Scholarship = {
  id: 'sch-1',
  student_id: 'student-1',
  name: 'Kader Muhammadiyah',
  type: 'internal',
  amount: 500000,
  benefit_kind: 'nominal',
  discount_target: 'all',
  period_start: '2026-12-14',
  period_end: null,
  status: 'active',
  note: null,
  student: { id: 'student-1', name: 'Ahmad Fauzan', classes: { name: '7A' } },
}

function renderModal() {
  const onSubmit = vi.fn()
  render(
    <ScholarshipModal
      editing={editing}
      saving={false}
      onClose={vi.fn()}
      onSubmit={onSubmit}
    />,
  )
  return onSubmit
}

describe('ScholarshipModal', () => {
  it('menampilkan ringkasan dari nilai yang sedang diedit', async () => {
    renderModal()
    expect(screen.getByText('Ringkasan')).toBeTruthy()
    expect(screen.getByText('Ahmad Fauzan · 7A')).toBeTruthy()
    expect(await screen.findByText(/500\.000/)).toBeTruthy()
    expect(screen.getByText('14/12/2026')).toBeTruthy()
    expect(screen.getAllByText('Semua biaya').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Internal').length).toBeGreaterThan(0)
  })

  it('mengirim payload yang sama setelah form divalidasi', async () => {
    const onSubmit = renderModal()
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      student_id: 'student-1',
      name: 'Kader Muhammadiyah',
      type: 'internal',
      amount: 500000,
      benefit_kind: 'nominal',
      discount_target: 'all',
      period_start: '2026-12-14',
    })
  })
})
