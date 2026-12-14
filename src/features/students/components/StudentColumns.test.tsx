import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, renderHook, screen } from '@testing-library/react'
import { useStudentColumns } from './StudentColumns'
import type { Student } from '../types'

afterEach(cleanup)

// jsdom tidak menyediakan matchMedia; sel nama memakai komponen yang membaca breakpoint.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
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

const female = {
  id: 's2',
  name: 'SITI AMINAH',
  gender: 'P',
  registration_code: 'REG-2',
  tags: [],
  classes: null,
  dorms: null,
} as unknown as Student

function columns(showStatus: boolean) {
  const { result } = renderHook(() =>
    useStudentColumns({
      privacy: false,
      photos: {},
      sortBy: undefined,
      canWrite: true,
      canDelete: true,
      onDetail: vi.fn(),
      onCard: vi.fn(),
      onEdit: vi.fn(),
      onDelete: vi.fn(),
      onTagClick: vi.fn(),
      showStatus,
    }),
  )
  return result.current
}

describe('kolom tabel santri', () => {
  it('menyembunyikan kolom Status saat daftar satu status', () => {
    expect(columns(false).map((c) => c.key)).not.toContain('status')
  })

  it('menampilkan kolom Status saat daftar campuran', () => {
    expect(columns(true).map((c) => c.key)).toContain('status')
  })

  it('menulis poin nol tanpa penekanan dan tanpa ikon', () => {
    const points = columns(false).find((c) => c.key === 'total_points')
    const renderCell = (points as { render?: (value: number) => ReactNode }).render
    expect(renderCell).toBeTypeOf('function')
    render(<>{renderCell!(0)}</>)
    expect(screen.getByText('0')).toBeTruthy()
    expect(document.querySelector('.anticon')).toBeNull()
  })

  it('menandai gender dengan ikon dan label di sel nama', () => {
    const name = columns(false).find((c) => c.key === 'name')
    const renderCell = (name as { render?: (value: unknown, row: Student) => ReactNode }).render
    expect(renderCell).toBeTypeOf('function')
    render(<>{renderCell!(null, female)}</>)
    expect(screen.getByText('Perempuan')).toBeTruthy()
    expect(document.querySelector('.anticon-woman')).toBeTruthy()
  })
})
