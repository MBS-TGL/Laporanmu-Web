import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { TabBar } from './TabBar'

afterEach(cleanup)

// jsdom tidak punya matchMedia maupun scrollIntoView; TabBar memakai keduanya.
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
Element.prototype.scrollIntoView = vi.fn()

describe('TabBar: angka di tab', () => {
  it('menampilkan jumlah di samping label', () => {
    render(
      <TabBar
        variant="pill"
        idPrefix="test"
        label="Bagian"
        value="archive"
        onChange={() => {}}
        items={[
          { key: 'archive', label: 'Arsip', count: 12 },
          { key: 'alumni', label: 'Alumni' },
        ]}
      />,
    )
    expect(screen.getByRole('tab', { name: /Arsip/ }).textContent).toContain('12')
    expect(screen.getByRole('tab', { name: 'Alumni' }).textContent).toBe('Alumni')
  })

  it('menyembunyikan angka nol', () => {
    render(
      <TabBar
        variant="pill"
        idPrefix="test"
        label="Bagian"
        value="tracer"
        onChange={() => {}}
        items={[{ key: 'tracer', label: 'Tracer', count: 0 }]}
      />,
    )
    expect(screen.getByRole('tab').textContent).toBe('Tracer')
  })
})
