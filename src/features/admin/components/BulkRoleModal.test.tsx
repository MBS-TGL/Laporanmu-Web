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

import { BulkRoleModal } from './BulkRoleModal'

afterEach(cleanup)

const ROLES = [
  { value: 'teacher', label: 'Guru' },
  { value: 'admin', label: 'Admin' },
  { value: 'developer', label: 'Developer' },
]

function renderModal(onApply = vi.fn()) {
  render(
    <BulkRoleModal
      open
      roles={ROLES}
      onCancel={() => {}}
      onApply={onApply}
    />,
  )
  return onApply
}

/**
 * Regresi: handler lama memakai `(e) => setBulkRole(e.target.value)` pada
 * AntD `Select`, padahal `onChange` memberi nilai. Akibatnya pilihan hilang dan
 * tombol Terapkan selamanya nonaktif.
 */
describe('BulkRoleModal', () => {
  it('tombol Terapkan nonaktif sebelum role dipilih', () => {
    renderModal()
    const apply = screen.getByRole('button', { name: 'Terapkan' }) as HTMLButtonElement
    expect(apply.disabled).toBe(true)
  })

  it('memilih role mengaktifkan Terapkan dan meneruskan role itu', () => {
    const onApply = renderModal()
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Role baru untuk akun terpilih' }))
    fireEvent.click(screen.getByText('Guru'))

    const apply = screen.getByRole('button', { name: 'Terapkan' }) as HTMLButtonElement
    expect(apply.disabled).toBe(false)
    fireEvent.click(apply)
    expect(onApply).toHaveBeenCalledWith('teacher')
  })

  it('role developer tetap bisa dipilih tetapi tidak bisa diterapkan lewat massal', () => {
    renderModal()
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Role baru untuk akun terpilih' }))
    fireEvent.click(screen.getByText('Developer'))
    const apply = screen.getByRole('button', { name: 'Terapkan' }) as HTMLButtonElement
    expect(apply.disabled).toBe(true)
  })
})
