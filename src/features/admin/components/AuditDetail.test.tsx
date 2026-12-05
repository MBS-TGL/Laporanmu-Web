import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { AuditDetail } from './AuditDetail'
import type { AuditLog } from '../types'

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

afterEach(cleanup)

function log(overrides: Partial<AuditLog> = {}): AuditLog {
  return {
    id: 'log-1',
    user_id: 'u-1',
    action: 'UPDATE',
    source: 'APP',
    table_name: 'students',
    record_id: 'student-1',
    old_data: null,
    new_data: null,
    actor_name: 'Ustadz Ahmad',
    actor_role: 'admin',
    ip_address: '10.0.0.1',
    user_agent: 'Mozilla/5.0',
    url: '/students/1',
    created_at: '2026-12-05T08:00:00Z',
    ...overrides,
  }
}

/**
 * Dulu kedua snapshot dirender sebagai JSON.stringify mentah. Sekarang hanya
 * field yang berubah yang ditampilkan, berdampingan.
 */
describe('AuditDetail', () => {
  it('menampilkan metadata forensik berlabel', () => {
    render(<AuditDetail log={log()} />)
    expect(screen.getByText('IP')).toBeTruthy()
    expect(screen.getByText('10.0.0.1')).toBeTruthy()
    expect(screen.getByText('URL')).toBeTruthy()
    expect(screen.getByText('User Agent')).toBeTruthy()
  })

  it('pasangan lama/baru hanya menampilkan field yang berubah', () => {
    render(
      <AuditDetail
        log={log({ old_data: { name: 'Budi', kelas: '7A' }, new_data: { name: 'Budi Santoso', kelas: '7A' } })}
      />,
    )
    expect(screen.getByText('Sebelum')).toBeTruthy()
    expect(screen.getByText('Sesudah')).toBeTruthy()
    expect(screen.getByText('Budi')).toBeTruthy()
    expect(screen.getByText('Budi Santoso')).toBeTruthy()
    // `kelas` tidak berubah, jadi tidak dirender sebagai baris perubahan
    expect(screen.queryByText('kelas')).toBeNull()
  })

  it('pasangan identik menyebut tidak ada perbedaan', () => {
    render(<AuditDetail log={log({ old_data: { name: 'Budi' }, new_data: { name: 'Budi' } })} />)
    expect(screen.getByText('Tidak ada perbedaan nilai antara snapshot lama dan baru.')).toBeTruthy()
  })

  it('snapshot tunggal dirender sebagai daftar kunci-nilai', () => {
    render(<AuditDetail log={log({ old_data: null, new_data: { role: 'admin' } })} />)
    expect(screen.getByText('role')).toBeTruthy()
    expect(screen.getByText('admin')).toBeTruthy()
  })

  it('tanpa snapshot menyebut datanya tidak ada', () => {
    render(<AuditDetail log={log()} />)
    expect(screen.getByText('Tidak ada snapshot data untuk entri ini.')).toBeTruthy()
  })

  it('tidak pernah merender JSON mentah bertanda kurung kurawal', () => {
    const { container } = render(
      <AuditDetail log={log({ old_data: { a: 1 }, new_data: { a: 2 } })} />,
    )
    expect(container.textContent).not.toContain('{"')
  })
})
