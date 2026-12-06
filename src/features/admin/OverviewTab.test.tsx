import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// Tipe mock sengaja longgar: tiap tes mengisi `data` dengan bentuk berbeda.
interface QueryStub {
  data?: unknown
  isPending: boolean
  isError: boolean
  isFetching: boolean
  dataUpdatedAt?: number
}

const mocks = vi.hoisted(() => {
  const stub = (): QueryStub => ({
    data: undefined,
    isPending: false,
    isError: false,
    isFetching: false,
    dataUpdatedAt: 0,
  })
  return {
    stats: stub(),
    integrity: stub(),
    activity: stub(),
    recent: stub(),
  }
})

const stat = () => ({ ...mocks.stats })

// Path relatif dari src/features/admin/ — `./hooks`, bukan `../hooks`
// (yang menunjuk ke src/features/hooks dan tidak ada, sehingga mock diam-diam
// tidak terpasang dan query asli yang berjalan).
vi.mock('./hooks', () => ({
  useTableStats: () => stat(),
  useIntegrityIssues: () => mocks.integrity,
  useAuditActivity: () => mocks.activity,
  useAuditLogs: () => mocks.recent,
  useDetachRefs: () => ({ mutate: vi.fn(), isPending: false }),
}))
// Semua path relatif dari src/features/admin/, jadi `../shared/*` (bukan
// `../../shared/*`). Path yang salah membuat vi.mock diam-diam tidak
// terpasang — dependensi asli tetap jalan dan tes menguji hal yang salah.
vi.mock('../shared/hooks/useFeatureFlags', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../shared/hooks/useFeatureFlags')>()),
  useFlag: () => true,
  useFlagMap: () => ({}),
}))
vi.mock('../shared/rbac/useRbac', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../shared/rbac/useRbac')>()),
  useRbac: () => ({ can: () => true }),
}))
vi.mock('../shared/components/ShellMotion', () => ({
  ShellItem: ({ children }: { children: ReactNode }) => children,
  ShellStagger: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('../shared/hooks/useShortcuts', () => ({
  useShortcuts: () => ({ open: vi.fn(), close: vi.fn(), isOpen: false, sections: [] }),
}))
vi.mock('../shared/components/ActionsSlot', () => ({
  useTabActions: () => null,
  TabActionsContext: { Provider: ({ children }: { children: ReactNode }) => children },
}))
vi.mock('./components/OverviewPanels', () => ({
  ActivityChart: () => <div>chart</div>,
  TableDistribution: () => <div>distribution</div>,
}))
vi.mock('./components/SystemHealth', () => ({ SystemHealth: () => <div>health</div> }))
vi.mock('./components/AuditRecent', () => ({ AuditRecent: () => <div>recent</div> }))
vi.mock('./components/useSetupSteps', () => ({
  useSetupSteps: () => ({ steps: [], loading: false }),
}))
vi.mock('../shared/components/ShortcutsModal', () => ({ ShortcutsModal: () => null }))

import { OverviewTab } from './tabs/OverviewTab'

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

/** `App.useApp()` butuh provider — bungkus dengan antd App + QueryClient. */
async function renderTab() {
  const [{ App }, { QueryClient, QueryClientProvider }] = await Promise.all([
    import('antd'),
    import('@tanstack/react-query'),
  ])
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <App>
          <OverviewTab active onNavigateTab={() => {}} />
        </App>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function reset() {
  const stub = (): QueryStub => ({
    data: undefined,
    isPending: false,
    isError: false,
    isFetching: false,
    dataUpdatedAt: 0,
  })
  Object.assign(mocks.stats, stub())
  Object.assign(mocks.integrity, stub())
  Object.assign(mocks.activity, stub())
  Object.assign(mocks.recent, stub())
}

describe('OverviewTab — ketahanan terhadap kegagalan query', () => {
  it('smoke: komponen benar-benar merender isi', async () => {
    reset()
    mocks.stats.data = [{ key: 'students', label: 'Santri', total: 10, active: 8, latest_created_at: null }]
    mocks.integrity.data = []
    const { container } = await renderTab()
    // Gagal di sini berarti seluruh describe di bawah tidak bermakna.
    expect(container.textContent?.length ?? 0).toBeGreaterThan(200)
  })


  /**
   * Regresi: dulu panel triage hanya dirender bila ada tabel terbesar ATAU
   * temuan. Saat statistik gagal DAN integritas kosong, panel lenyap —
   * justru ketika staf paling butuh melihat status sistem.
   */
  it('panel "Perlu Tindakan" tetap tampil saat statistik gagal', async () => {
    reset()
    mocks.stats.isError = true
    await renderTab()
    expect(screen.getByRole('heading', { name: /Perlu Tindakan/ })).toBeTruthy()
    expect(screen.getByText(/Volume tabel gagal dibaca/)).toBeTruthy()
  })

  it('tidak menulis "tidak ada temuan" saat pemeriksaan integritas gagal', async () => {
    reset()
    mocks.integrity.isError = true
    mocks.stats.data = [{ key: 'students', label: 'Santri', total: 10, active: 8, latest_created_at: null }]
    await renderTab()
    expect(screen.queryByText('Tidak ada temuan integritas yang perlu ditindaklanjuti.')).toBeNull()
    expect(screen.getByText(/Pemeriksaan integritas gagal dijalankan/)).toBeTruthy()
  })

  it('menampilkan "Gagal dimuat" pada metrik, bukan angka menyesatkan', async () => {
    reset()
    mocks.stats.isError = true
    await renderTab()
    expect(screen.getAllByText('Gagal dimuat').length).toBeGreaterThanOrEqual(3)
  })

  it('kondisi normal tidak menampilkan penanda gagal', async () => {
    reset()
    mocks.stats.data = [{ key: 'students', label: 'Santri', total: 10, active: 8, latest_created_at: null }]
    mocks.integrity.data = []
    await renderTab()
    expect(screen.queryByText('Gagal dimuat')).toBeNull()
    // Panel tetap ada dan menyatakan bersih, bukan menghilang.
    expect(screen.getByRole('heading', { name: /Perlu Tindakan/ })).toBeTruthy()
    expect(screen.getByText('Tidak ada temuan integritas dan semua langkah setup selesai.')).toBeTruthy()
  })
})
