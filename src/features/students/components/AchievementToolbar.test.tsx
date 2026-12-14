import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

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

import { AchievementToolbar, type AchievementFilterValues } from './AchievementToolbar'

afterEach(cleanup)

const BASE_FILTERS: AchievementFilterValues = {
  search: '',
  academicYearId: '',
  semester: '',
  classId: '',
  type: '',
  category: '',
  level: '',
}

function renderToolbar(options: {
  showAdvanced?: boolean
  grouped?: boolean
  archived?: boolean
  filters?: Partial<AchievementFilterValues>
} = {}) {
  const onFilterChange = vi.fn()
  const onClearFilters = vi.fn()
  const onToggleAdvanced = vi.fn()
  const onToggleGrouped = vi.fn()
  const onToggleArchived = vi.fn()
  render(
    <AchievementToolbar
      filters={{ ...BASE_FILTERS, ...options.filters }}
      onSearchChange={vi.fn()}
      onFilterChange={onFilterChange}
      onClearFilters={onClearFilters}
      years={[{ value: 'ta', label: '2025/2026' }]}
      classes={[{ value: 'k', label: '7A' }]}
      showAdvanced={options.showAdvanced ?? true}
      onToggleAdvanced={onToggleAdvanced}
      grouped={options.grouped ?? false}
      onToggleGrouped={onToggleGrouped}
      archived={options.archived ?? false}
      onToggleArchived={onToggleArchived}
    />,
  )
  return { onFilterChange, onClearFilters, onToggleAdvanced, onToggleGrouped, onToggleArchived }
}

describe('AchievementToolbar', () => {
  it('menampilkan filter kategori dan tingkat di baris lanjutan', () => {
    renderToolbar({ filters: { category: 'lomba', level: 'nasional' } })

    expect(screen.getByText('Kelas')).toBeTruthy()
    expect(screen.getByText('Kategori: Lomba')).toBeTruthy()
    expect(screen.getByText('Tingkat: Nasional')).toBeTruthy()
  })

  it('baris lanjutan disembunyikan sampai tombol Lainnya ditekan', () => {
    const { onToggleAdvanced } = renderToolbar({ showAdvanced: false })

    expect(screen.queryByText('Kelas')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Lainnya/ }))
    expect(onToggleAdvanced).toHaveBeenCalled()
  })

  it('Reset semua menghapus seluruh filter aktif', () => {
    const { onClearFilters } = renderToolbar({
      filters: { category: 'lomba', level: 'nasional' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Hapus semua filter' }))
    expect(onClearFilters).toHaveBeenCalled()
  })

  it('toggle tampilan per lomba memanggil handler', () => {
    const { onToggleGrouped } = renderToolbar()

    fireEvent.click(screen.getByText('Per lomba'))
    expect(onToggleGrouped).toHaveBeenCalledWith(true)
  })

  it('tombol Arsip meminta mode terarsip', () => {
    const { onToggleArchived } = renderToolbar()

    fireEvent.click(screen.getByRole('button', { name: /Arsip/ }))
    expect(onToggleArchived).toHaveBeenCalledWith(true)
  })
})
