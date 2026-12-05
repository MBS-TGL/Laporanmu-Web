import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'

interface QueryStub {
  data?: { data: unknown[]; total: number }
  isPending: boolean
  isError: boolean
  isFetching: boolean
  error?: Error
  refetch: () => void
}

const mocks = vi.hoisted(() => ({
  auditFilters: [] as Array<Record<string, unknown>>,
  logs: {
    data: { data: [], total: 0 },
    isPending: false,
    isError: false,
    isFetching: false,
    error: undefined,
    refetch: () => {},
  } as QueryStub,
}))

vi.mock('../hooks', () => ({
  useAuditLogs: (filters: Record<string, unknown>) => {
    mocks.auditFilters.push(filters)
    return mocks.logs
  },
  useProfiles: () => ({ data: [], isLoading: false }),
}))

vi.mock('../api', () => ({
  TABLE_LABELS: { students: 'Santri' },
  fetchAuditLogsForExport: vi.fn(async () => []),
}))

vi.mock('../../../shared/utils/auditLogger', () => ({ logAudit: vi.fn() }))
vi.mock('../../../shared/hooks/useShortcuts', () => ({
  useShortcuts: () => ({ open: vi.fn(), close: vi.fn(), isOpen: false, sections: [] }),
}))
vi.mock('../../../shared/components/ShortcutsModal', () => ({ ShortcutsModal: () => null }))
vi.mock('../../../shared/components/ActionsSlot', () => ({
  useTabActions: () => null,
  TabActionsContext: { Provider: ({ children }: { children: ReactNode }) => children },
}))

import { AuditTab } from './AuditTab'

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

function resetLogs() {
  Object.assign(mocks.logs, {
    data: { data: [], total: 0 },
    isPending: false,
    isError: false,
    isFetching: false,
    error: undefined,
    refetch: () => {},
  })
}

beforeEach(() => {
  mocks.auditFilters = []
  resetLogs()
})

afterEach(cleanup)

function UrlProbe() {
  const location = useLocation()
  return <div data-testid="url">{location.pathname + location.search}</div>
}

function renderTab(entry = '/admin?tab=audit') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <AuditTab active />
      <UrlProbe />
    </MemoryRouter>,
  )
}

const url = () => screen.getByTestId('url').textContent ?? ''
const latestFilters = () => mocks.auditFilters[mocks.auditFilters.length - 1]

/**
 * Regresi: input Record ID menulis `recordId`, sementara pembaca URL
 * memakai `record_id`. Filter tidak pernah menyaring dan URL tercemar key liar.
 */
describe('AuditTab — filter Record ID', () => {
  it('menulis record_id ke URL, bukan recordId', async () => {
    renderTab()
    fireEvent.change(screen.getByPlaceholderText('Record ID'), { target: { value: 'abc-123' } })
    await waitFor(() => expect(url()).toContain('record_id=abc-123'))
    expect(url()).not.toContain('recordId=')
  })

  it('meneruskan record_id ke query audit', async () => {
    renderTab('/admin?tab=audit&record_id=abc-123')
    await waitFor(() => expect(latestFilters()?.recordId).toBe('abc-123'))
  })
})

/**
 * Regresi: dulu kegagalan query tampil sebagai "Belum ada aktivitas tercatat",
 * klaim palsu tentang data yang sebenarnya tidak diketahui.
 */
describe('AuditTab — state wajib', () => {
  it('kegagalan query menampilkan galat, bukan klaim kosong', () => {
    mocks.logs.isError = true
    mocks.logs.error = new Error('koneksi ditolak')
    renderTab()
    expect(screen.getByText('Gagal memuat jejak audit')).toBeTruthy()
    expect(screen.getByText('koneksi ditolak')).toBeTruthy()
    expect(screen.queryByText('Belum ada aktivitas audit yang tercatat.')).toBeNull()
  })

  it('kosong tanpa filter menyebut belum ada data', () => {
    renderTab()
    expect(screen.getByText('Belum ada aktivitas audit yang tercatat.')).toBeTruthy()
  })

  it('kosong dengan filter menyebut tidak cocok, bukan belum ada data', () => {
    renderTab('/admin?tab=audit&action=DELETE')
    expect(screen.getByText('Tidak ada entri yang cocok dengan filter.')).toBeTruthy()
    expect(screen.queryByText('Belum ada aktivitas audit yang tercatat.')).toBeNull()
  })
})
