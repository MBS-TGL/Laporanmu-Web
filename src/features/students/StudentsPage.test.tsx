import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Student } from './types'

const mocks = vi.hoisted(() => ({
  detail: null as Student | null,
  setDetail: vi.fn(),
  role: 'developer' as string,
  stateHook: vi.fn(),
  activeProps: [] as Record<string, unknown>[],
  students: [{ id: 's1', name: 'BUDI', status: 'active' } as Student],
}))

vi.mock('./components/useStudentPageState', () => ({ useStudentPageState: mocks.stateHook }))
vi.mock('./hooks', () => ({
  useCreateStudent: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
  useUpdateStudent: () => ({ mutate: vi.fn(), isPending: false }),
  useSaveStudentGuardians: () => ({ mutateAsync: vi.fn() }),
  useGenerateStudentPins: () => ({ mutateAsync: vi.fn() }),
  useDeleteStudent: () => ({ mutate: vi.fn() }),
  useBulkDeleteStudents: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useBulkRestoreStudents: () => ({ mutate: vi.fn() }),
  useBulkUpdateTags: () => ({ mutate: vi.fn(), isPending: false }),
  useStudentTabCounts: () => ({ archived: 0, alumni: 0 }),
}))
vi.mock('./tracerHooks', () => ({ useTracerSummary: () => ({ data: [] }) }))
vi.mock('./components/useStudentActions', () => ({
  useStudentActions: () => ({
    mutations: { create: { isPending: false }, update: { isPending: false }, bulkDelete: {}, generatePins: {} },
    openCreate: vi.fn(), openImport: vi.fn(), openExport: vi.fn(), togglePrivacy: vi.fn(),
    handleRefresh: vi.fn(), handleSubmit: vi.fn(), openEdit: vi.fn(), handleDelete: vi.fn(),
    bulkArchive: vi.fn(), bulkGeneratePins: vi.fn(),
  }),
}))
vi.mock('./components/StudentColumns', () => ({ useStudentColumns: () => [], SORT_PAIRS: {} }))
vi.mock('./components/HeaderMenu', () => ({ useHeaderMenu: () => ({ items: [] }) }))
vi.mock('./components/StudentModals', () => ({ StudentModals: () => null }))
vi.mock('./tabs/ActiveTab', () => ({
  ActiveTab: (props: Record<string, unknown>) => {
    mocks.activeProps.push(props)
    return <div>panel-aktif</div>
  },
}))
vi.mock('./ArchivePage', () => ({ ArchivePage: () => <div>panel-arsip</div> }))
vi.mock('./tabs/WaliTab', () => ({ WaliTab: () => <div>panel-wali</div> }))
vi.mock('./AlumniPage', () => ({ AlumniPage: () => <div>panel-alumni</div> }))
vi.mock('./PromotePage', () => ({ PromoteModal: () => null }))
vi.mock('../../shared/hooks/useProfile', () => ({
  useProfile: () => ({ role: mocks.role }),
  usePermissions: () => ({ canWrite: true, canDelete: true }),
}))
vi.mock('../../shared/hooks/useShortcuts', () => ({
  useShortcuts: () => ({ toggle: vi.fn(), open: vi.fn(), close: vi.fn(), isOpen: false, sections: [] }),
}))
vi.mock('../../shared/components/ShellMotion', () => ({
  ShellItem: ({ children }: { children: ReactNode }) => children,
  ShellStagger: ({ children }: { children: ReactNode }) => children,
}))

import { StudentsPage } from './StudentsPage'

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver
// TabBar menarik tab aktif ke tengah lewat scrollIntoView; jsdom tidak punya.
Element.prototype.scrollIntoView = vi.fn()

// jsdom tidak menyediakan matchMedia; TabBar memakai antd Grid.useBreakpoint.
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

function renderPage(entry = '/students') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <StudentsPage />
    </MemoryRouter>,
  )
}

describe('StudentsPage', () => {
  beforeEach(() => {
    mocks.detail = null
    mocks.role = 'developer'
    mocks.activeProps = []
    mocks.setDetail.mockClear()
    mocks.stateHook.mockReset()
    mocks.stateHook.mockImplementation(() => ({
      search: '', setSearch: vi.fn(), debouncedSearch: '', classId: undefined, setClassId: vi.fn(),
      dormId: undefined, setDormId: vi.fn(), tag: undefined, setTag: vi.fn(), gender: undefined,
      setGender: vi.fn(), status: 'active', setStatus: vi.fn(), sortBy: undefined, setSortBy: vi.fn(),
      missing: undefined, setMissing: vi.fn(), pointMode: undefined, setPointMode: vi.fn(),
      wafaMode: undefined, setWafaMode: vi.fn(), showAdvanced: false, setShowAdvanced: vi.fn(),
      selectedIds: [], setSelectedIds: vi.fn(), privacy: false, setPrivacy: vi.fn(),
      formOpen: false, setFormOpen: vi.fn(), importOpen: false, setImportOpen: vi.fn(),
      resetOpen: false, setResetOpen: vi.fn(), bulkPhotoOpen: false, setBulkPhotoOpen: vi.fn(),
      exportOpen: false, setExportOpen: vi.fn(), exportScope: 'filtered', setExportScope: vi.fn(),
      moveOpen: false, setMoveOpen: vi.fn(), graduateOpen: false, setGraduateOpen: vi.fn(),
      waOpen: false, setWaOpen: vi.fn(),
      cardStudents: null, setCardStudents: vi.fn(), bulkCardOpen: false, setBulkCardOpen: vi.fn(),
      labelOpen: false, setLabelOpen: vi.fn(),
      scanOpen: false, setScanOpen: vi.fn(), editing: null, setEditing: vi.fn(),
      detail: mocks.detail, setDetail: mocks.setDetail,
      classesQuery: { data: [], isPending: false }, dormsQuery: { data: [], isPending: false },
      statsQuery: { data: { total: 207 }, isPending: false, refetch: vi.fn() },
      studentsQuery: { data: { data: mocks.students, total: 207 }, isPending: false, isFetching: false, isError: false, error: null, refetch: vi.fn() },
      allStudents: mocks.students, isRefreshing: false, totalActive: 207, isTruncated: false,
      selectedIdSet: new Set<string>(), selectedStudents: [], alreadyPinned: 0, tagOptions: [],
      noPinCount: 0, noWafaCount: 0, rows: mocks.students, pg: { pagination: {} },
      paginatedRows: mocks.students, photos: {}, advFilterCount: 0,
      filterChips: [], allFilteredSelected: false,
      view: { search: '', status: 'active', gender: undefined, classId: undefined, dormId: undefined, tag: undefined, sortBy: undefined, missing: undefined, pointMode: undefined, wafaMode: undefined, page: 1 },
      clearFilters: vi.fn(), applyQuery: vi.fn(),
      savedViews: [], saveViewOpen: false, setSaveViewOpen: vi.fn(), saveView: vi.fn(), removeView: vi.fn(),
    }))
  })

  afterEach(cleanup)

  it('membuka tab Santri Aktif dan berpindah ke tab lain', async () => {
    renderPage()
    expect(screen.getByText('panel-aktif')).toBeTruthy()
    // Tab dua tingkat: Alumni ada di dalam grup "Riwayat".
    fireEvent.click(screen.getByRole('tab', { name: 'Riwayat' }))
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Alumni' })).toBeTruthy(), {
      timeout: 15000,
    })
    fireEvent.click(screen.getByRole('tab', { name: 'Alumni' }))
    await waitFor(() => expect(screen.getByText('panel-alumni')).toBeTruthy(), { timeout: 15000 })
  }, 20000)

  // Filter dari URL dibaca oleh useStudentPageState (di-mock di sini) — perilaku
  // parse/serialize URL diuji langsung di listView.test.ts.
  it('meneruskan tampilan dan aksi tampilan tersimpan ke tab Aktif', () => {
    renderPage('/students?classId=c1')
    const props = mocks.activeProps.at(-1)!
    const views = props.views as Record<string, unknown>
    expect(views.savedViews).toEqual([])
    expect(views.applyQuery).toBeTypeOf('function')
    expect(views.setSaveViewOpen).toBeTypeOf('function')
  })

  it('membuka detail santri dari deep link ?student=', () => {
    renderPage('/students?student=s1')
    expect(mocks.setDetail).toHaveBeenCalledWith(mocks.students[0])
  })

  it('tautan ?tab=guardian dari role tanpa izin jatuh ke tab default', () => {
    mocks.role = 'teacher'
    renderPage('/students?tab=guardian')
    // Sebelum diperbaiki, `?tab=` dianggap sah walau tab itu disembunyikan,
    // grup "Data" membuang sub-nya, dan tidak ada panel yang ter-render.
    expect(screen.getByText('panel-aktif')).toBeTruthy()
    expect(screen.queryByText('panel-wali')).toBeNull()
  })

  it('meneruskan filter dan seleksi ke tab Aktif sebagai grup props', () => {
    renderPage()
    const props = mocks.activeProps.at(-1)!
    expect((props.filters as Record<string, unknown>).status).toBe('active')
    expect((props.selection as Record<string, unknown>).allFilteredSelected).toBe(false)
  })
})
