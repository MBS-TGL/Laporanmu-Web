import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'

const mocks = vi.hoisted(() => ({
  can: (() => true) as (perm: string) => boolean,
  apiFlag: true,
  activeProps: [] as Array<{ tab: string; active: boolean }>,
}))

// Setiap tab diganti stub yang mencatat prop `active` — inti pengujian adalah
// shell (URL, RBAC, gerbang aksi), bukan isi tab. Stub ditulis inline karena
// factory `vi.mock` di-hoist ke atas file (tidak boleh menutup variabel top-level).
vi.mock('./tabs/OverviewTab', () => ({
  OverviewTab: ({ active }: { active: boolean }) => {
    mocks.activeProps.push({ tab: 'OverviewTab', active })
    return <div>panel-overview</div>
  },
}))
vi.mock('./tabs/InsightsTab', () => ({
  InsightsTab: ({ active }: { active: boolean }) => {
    mocks.activeProps.push({ tab: 'InsightsTab', active })
    return <div>panel-insights</div>
  },
}))
vi.mock('./tabs/UsersTab', () => ({
  UsersTab: ({ active }: { active: boolean }) => {
    mocks.activeProps.push({ tab: 'UsersTab', active })
    return <div>panel-users</div>
  },
}))
vi.mock('./tabs/RolesTab', () => ({ RolesTab: () => <div>panel-roles</div> }))
vi.mock('./tabs/FlagsTab', () => ({
  FlagsTab: ({ active }: { active: boolean }) => {
    mocks.activeProps.push({ tab: 'FlagsTab', active })
    return <div>panel-settings</div>
  },
}))
vi.mock('./tabs/AutomationTab', () => ({
  AutomationTab: ({ active }: { active: boolean }) => {
    mocks.activeProps.push({ tab: 'AutomationTab', active })
    return <div>panel-automation</div>
  },
}))
vi.mock('./tabs/DatabaseTab', () => ({
  DatabaseTab: ({ active }: { active: boolean }) => {
    mocks.activeProps.push({ tab: 'DatabaseTab', active })
    return <div>panel-database</div>
  },
}))
vi.mock('./tabs/TrashTab', () => ({
  TrashTab: ({ active }: { active: boolean }) => {
    mocks.activeProps.push({ tab: 'TrashTab', active })
    return <div>panel-trash</div>
  },
}))
vi.mock('./tabs/StorageTab', () => ({
  StorageTab: ({ active }: { active: boolean }) => {
    mocks.activeProps.push({ tab: 'StorageTab', active })
    return <div>panel-storage</div>
  },
}))
vi.mock('./tabs/MediaTab', () => ({
  MediaTab: ({ active }: { active: boolean }) => {
    mocks.activeProps.push({ tab: 'MediaTab', active })
    return <div>panel-media</div>
  },
}))
vi.mock('./tabs/AuditTab', () => ({ AuditTab: () => <div>panel-audit</div> }))
vi.mock('./tabs/IntegrationsTab', () => ({
  IntegrationsTab: ({ active }: { active: boolean }) => {
    mocks.activeProps.push({ tab: 'IntegrationsTab', active })
    return <div>panel-integrations</div>
  },
}))
vi.mock('./tabs/PortalAccessTab', () => ({
  PortalAccessTab: ({ active }: { active: boolean }) => {
    mocks.activeProps.push({ tab: 'PortalAccessTab', active })
    return <div>panel-portal</div>
  },
}))

vi.mock('./hooks', () => ({
  useTableStats: () => ({ data: [{ key: 'students', total: 120 }], isPending: false }),
}))
vi.mock('./api', () => ({ TABLE_CONFIG: [{ key: 'students' }, { key: 'profiles' }] }))
vi.mock('../../shared/hooks/useFeatureFlags', () => ({ useFlag: () => mocks.apiFlag }))
vi.mock('../../shared/rbac/useRbac', () => ({ useRbac: () => ({ can: mocks.can }) }))
vi.mock('../../shared/components/ShellMotion', () => ({
  ShellItem: ({ children }: { children: ReactNode }) => children,
  ShellStagger: ({ children }: { children: ReactNode }) => children,
}))

import { AdminPage } from './AdminPage'

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver
Element.prototype.scrollIntoView = vi.fn()

// jsdom tidak menyediakan matchMedia; antd Grid.useBreakpoint membutuhkannya.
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

function UrlProbe() {
  const location = useLocation()
  return <div data-testid="url">{location.pathname + location.search}</div>
}

function renderPage(entry = '/admin') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <AdminPage />
      <UrlProbe />
    </MemoryRouter>,
  )
}

const url = () => screen.getByTestId('url').textContent

function grantAllExcept(denied: string[]) {
  mocks.can = (perm) => !denied.includes(perm)
}

describe('AdminPage shell', () => {
  beforeEach(() => {
    mocks.activeProps = []
    mocks.apiFlag = true
    grantAllExcept([])
  })

  afterEach(cleanup)

  it('merender lima tab utama, bukan 13 tab datar', () => {
    renderPage()
    const tabs = screen.getAllByRole('tab')
    const groupLabels = ['Ringkasan', 'Pengguna & Akses', 'Sistem & Otomasi', 'Data & Penyimpanan', 'Audit & AI']
    for (const label of groupLabels) {
      expect(tabs.some((t) => t.textContent === label)).toBe(true)
    }
    expect(tabs.some((t) => t.textContent === 'Jejak Audit')).toBe(false)
  })

  it('?tab=roles mengaktifkan grup Pengguna & Akses dan pill Peran & Hak Akses', async () => {
    renderPage('/admin?tab=roles')
    expect(await screen.findByText('panel-roles')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Peran & Hak Akses' })).toBeTruthy()
    const groupTab = screen.getByRole('tab', { name: 'Pengguna & Akses' })
    expect(groupTab.getAttribute('aria-selected')).toBe('true')
    const pills = screen.getByRole('tablist', { name: 'Bagian Pengguna & Akses' })
    const rolesPill = Array.from(pills.querySelectorAll('[role="tab"]')).find(
      (el) => el.textContent === 'Peran & Hak Akses',
    )
    expect(rolesPill?.getAttribute('aria-selected')).toBe('true')
    expect(url()).toBe('/admin?tab=roles')
  })

  it('menulis ulang key grup di URL ke sub pertama', async () => {
    renderPage('/admin?tab=users-access')
    await waitFor(() => expect(url()).toBe('/admin?tab=users'))
    expect(await screen.findByText('panel-users')).toBeTruthy()
  })

  it('menulis ulang key legacy ke key sub kanonik', async () => {
    renderPage('/admin?tab=pengguna')
    await waitFor(() => expect(url()).toBe('/admin?tab=users'))
  })

  it('mempertahankan judul dinamis tab database', () => {
    renderPage('/admin?tab=database')
    expect(screen.getByRole('heading', { name: 'Basis Data' })).toBeTruthy()
    expect(screen.getByText('2 tabel terpantau · 120 total baris')).toBeTruthy()
  })

  it('menyembunyikan grup yang seluruh sub-nya tak berhak', async () => {
    grantAllExcept(['admin:users', 'admin:roles', 'admin:access', 'admin:settings', 'admin:automation', 'admin:integrations', 'admin:database', 'admin:storage', 'admin:audit'])
    renderPage('/admin?tab=media')
    const tabs = screen.getAllByRole('tab').map((t) => t.textContent)
    expect(tabs).not.toContain('Pengguna & Akses')
    expect(tabs).not.toContain('Sistem & Otomasi')
    expect(tabs).not.toContain('Audit & AI')
    expect(await screen.findByText('panel-media')).toBeTruthy()
  })

  it('menyembunyikan sub Integrasi saat flag system.api mati', () => {
    mocks.apiFlag = false
    renderPage('/admin?tab=automation')
    const pills = screen.getByRole('tablist', { name: 'Bagian Sistem & Otomasi' })
    const labels = Array.from(pills.querySelectorAll('[role="tab"]')).map((el) => el.textContent)
    expect(labels).toEqual(['Pengaturan Sistem', 'Otomasi'])
  })

  it('URL sub yang tak berhak jatuh ke grup pertama yang terlihat', async () => {
    grantAllExcept(['admin:access', 'admin:users', 'admin:roles', 'admin:settings', 'admin:automation', 'admin:integrations', 'admin:database', 'admin:storage', 'admin:audit', 'trash:read'])
    renderPage('/admin?tab=roles')
    await waitFor(() => expect(url()).toBe('/admin?tab=media'))
    expect(screen.getByText('panel-media')).toBeTruthy()
  })

  it('berpindah grup lewat tab bar menulis URL ke sub pertama grup', async () => {
    renderPage('/admin?tab=overview')
    fireEvent.click(screen.getByRole('tab', { name: 'Data & Penyimpanan' }))
    await waitFor(() => expect(url()).toBe('/admin?tab=database'))
    expect(screen.getByText('panel-database')).toBeTruthy()
  })

  it('berpindah pill menulis URL dan mengganti konten', async () => {
    renderPage('/admin?tab=users')
    expect(screen.getByText('panel-users')).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: 'Akses Portal' }))
    await waitFor(() => expect(url()).toBe('/admin?tab=portal'))
    expect(await screen.findByText('panel-portal')).toBeTruthy()
  })

  it('hanya mengirim active=true ke sub yang benar-benar aktif', async () => {
    renderPage('/admin?tab=users')
    fireEvent.click(screen.getByRole('tab', { name: 'Akses Portal' }))
    await waitFor(() => expect(url()).toBe('/admin?tab=portal'))
    const users = mocks.activeProps.filter((p) => p.tab === 'UsersTab').at(-1)
    const portal = mocks.activeProps.filter((p) => p.tab === 'PortalAccessTab').at(-1)
    expect(users?.active).toBe(false)
    expect(portal?.active).toBe(true)
  })

  it('sub yang pernah dibuka tetap ter-mount saat pindah pill', async () => {
    renderPage('/admin?tab=users')
    fireEvent.click(screen.getByRole('tab', { name: 'Akses Portal' }))
    await waitFor(() => expect(url()).toBe('/admin?tab=portal'))
    // Panel Users disembunyikan, bukan di-unmount (state & cache query awet).
    const usersPanel = document.getElementById('admin-users-access-panel-users')
    expect(usersPanel).not.toBeNull()
    expect(usersPanel?.hasAttribute('hidden')).toBe(true)
    expect(screen.getByText('panel-portal')).toBeTruthy()
  })

  it('grup non-aktif tidak di-mount (query tidak jalan di latar)', () => {
    renderPage('/admin?tab=users')
    expect(document.getElementById('admin-audit-ai-panel-audit')).toBeNull()
    expect(document.getElementById('admin-data-storage-panel-database')).toBeNull()
  })

  it('panah kiri/kanan memindahkan pill dan fokus', async () => {
    renderPage('/admin?tab=users')
    const pill = screen.getByRole('tab', { name: 'Pengguna' })
    pill.focus()
    fireEvent.keyDown(pill, { key: 'ArrowRight' })
    await waitFor(() => expect(url()).toBe('/admin?tab=roles'))
    expect(screen.getByRole('tab', { name: 'Peran & Hak Akses' }).getAttribute('tabIndex')).toBe('0')
    expect(screen.getByRole('tab', { name: 'Pengguna' }).getAttribute('tabIndex')).toBe('-1')
  })

  it('tab tunggal (Ringkasan) tidak merender bar pill', () => {
    renderPage('/admin?tab=overview')
    expect(screen.queryByRole('tablist', { name: 'Bagian Ringkasan' })).toBeNull()
    expect(screen.getByText('panel-overview')).toBeTruthy()
  })
})
