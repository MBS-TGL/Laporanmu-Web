import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver
Element.prototype.scrollIntoView = vi.fn()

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

import { StructureTab } from './StructureTab'
import type { PositionAssignment, StaffPosition } from '../types'

afterEach(cleanup)

const POSITION: StaffPosition = {
  id: 'p1',
  key: 'kepala_sekolah',
  label: 'Kepala Sekolah',
  label_ar: null,
  description: 'Memimpin penyelenggaraan pendidikan.',
  group_key: 'leadership',
  sort_order: 1,
  is_signing: true,
  deleted_at: null,
}

function assignment(over: Partial<PositionAssignment> = {}): PositionAssignment {
  return {
    id: 'a1',
    position_id: 'p1',
    employee_id: 't1',
    academic_year_id: 'y1',
    entity_id: null,
    started_at: '2026-01-01',
    ended_at: null,
    is_primary: false,
    decree_no: null,
    note: null,
    deleted_at: null,
    employees: { id: 't1', name: 'Khoirul Anwar', photo_url: null },
    ...over,
  }
}

function renderTab(props: Partial<Parameters<typeof StructureTab>[0]> = {}) {
  const onAssign = vi.fn()
  const onSetPrimary = vi.fn()
  render(
    <StructureTab
      positions={[POSITION]}
      assignments={[]}
      loading={false}
      error={null}
      canWrite
      onRetry={() => {}}
      onAssign={onAssign}
      onEdit={() => {}}
      onSetPrimary={onSetPrimary}
      onAddPosition={() => {}}
      onEditPosition={() => {}}
      {...props}
    />,
  )
  return { onAssign, onSetPrimary }
}

/**
 * Regresi dari laporan pengguna: "beberapa ada yang sudah ku input tapi kok
 * gak aktif ya", dengan kartu menampilkan "Pemegang · +1 pemegang" untuk satu
 * orang yang sama.
 */
describe('StructureTab — pemegang belum ditandai utama', () => {
  it('satu pemegang tidak dihitung dua kali', () => {
    renderTab({ assignments: [assignment({ is_primary: false })] })
    expect(screen.getByText('Khoirul Anwar')).toBeTruthy()
    // Dulu muncul "Pemegang · +1 pemegang" untuk orang yang sama.
    expect(screen.queryByText(/\+1 pemegang/)).toBeNull()
    expect(screen.getByText(/belum ditandai utama/)).toBeTruthy()
  })

  it('jabatan yang sudah berisi TIDAK menawarkan "Tetapkan"', () => {
    renderTab({ assignments: [assignment({ is_primary: false })] })
    // "Tetapkan" membuat penugasan BARU; itu salah untuk jabatan yang terisi.
    expect(screen.queryByRole('button', { name: 'Tetapkan' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Jadikan utama' })).toBeTruthy()
  })

  it('"Jadikan utama" memperbarui penugasan yang ada, bukan membuat baru', () => {
    const { onAssign, onSetPrimary } = renderTab({
      assignments: [assignment({ is_primary: false })],
    })
    fireEvent.click(screen.getByRole('button', { name: 'Jadikan utama' }))
    expect(onSetPrimary).toHaveBeenCalledTimes(1)
    expect(onSetPrimary.mock.calls[0][0].id).toBe('a1')
    expect(onAssign).not.toHaveBeenCalled()
  })

  it('jabatan kosong tetap menawarkan "Tetapkan"', () => {
    const { onAssign } = renderTab({ assignments: [] })
    fireEvent.click(screen.getByRole('button', { name: 'Tetapkan' }))
    expect(onAssign).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Belum ditetapkan')).toBeTruthy()
  })
})
