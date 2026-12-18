import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Scholarship } from '../scholarship'

const mocks = vi.hoisted(() => ({
  rows: [] as Scholarship[],
}))

vi.mock('../scholarship', () => ({
  useScholarships: () => ({
    data: mocks.rows,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useCreateScholarship: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateScholarship: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteScholarship: () => ({ mutate: vi.fn(), isPending: false }),
  useArchiveScholarships: () => ({ mutate: vi.fn(), isPending: false }),
}))

vi.mock('../../../shared/hooks/useProfile', () => ({
  usePermissions: () => ({ canWrite: false, canDelete: false }),
}))

import { ScholarshipTab } from './ScholarshipTab'

afterEach(cleanup)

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

const row: Scholarship = {
  id: 'sch-1',
  student_id: 'student-1',
  name: 'Kader Muhammadiyah',
  type: 'internal',
  amount: 0,
  benefit_kind: 'full',
  discount_target: 'all',
  period_start: '2026-12-13',
  period_end: null,
  status: 'active',
  note: null,
  student: {
    id: 'student-1',
    name: 'MUHAMMAD FAUZI RAIS',
    classes: { name: '12A Boarding Putra' },
  },
}

function renderTab() {
  return render(
    <MemoryRouter initialEntries={['/students?tab=scholarship']}>
      <ScholarshipTab />
    </MemoryRouter>,
  )
}

describe('ScholarshipTab', () => {
  it('menampilkan nama santri Title Case, bukan KAPITAL dari database', () => {
    mocks.rows = [row]
    renderTab()
    expect(screen.getAllByText('Muhammad Fauzi Rais').length).toBeGreaterThan(0)
    expect(screen.queryByText('MUHAMMAD FAUZI RAIS')).toBeNull()
  })
})
