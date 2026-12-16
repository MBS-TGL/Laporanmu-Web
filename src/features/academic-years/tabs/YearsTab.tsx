import { useCallback, useMemo, useRef, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Dropdown,
  Grid,
  Space,
  Table,
  Tooltip,
  theme,
  type InputRef,
  type TableProps,
} from 'antd'
import {
  DeleteOutlined,
  ExportOutlined,
  LockOutlined,
  MoreOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
  UnlockOutlined,
} from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { ActionBar } from '../../../shared/components/ActionBar'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import type { FilterChip } from '../../../shared/components/FilterChips'
import { ShortcutsModal } from '../../../shared/components/ShortcutsModal'
import { sortByFromTableChange } from '../../../shared/utils/tableSort'
import { useShortcuts } from '../../../shared/hooks/useShortcuts'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useUrlFilter } from '../../../shared/hooks/useUrlFilter'
import { supabase } from '../../../lib/supabase'
import {
  useAcademicYears,
  useCreateAcademicYear,
  useUpdateAcademicYear,
} from '../hooks'
import { useYearBulkActions } from '../useYearBulkActions'
import { useYearItemActions } from '../useYearItemActions'
import { buildYearColumns } from '../components/YearColumns'
import { YearEmpty } from '../components/YearEmpty'
import { YearExport } from '../components/YearExport'
import { YearForm } from '../components/YearForm'
import { YearImport } from '../components/YearImport'
import { YearRecapDrawer } from '../components/YearRecapDrawer'
import { YearStats } from '../components/YearStats'
import { YearToolbar } from '../components/YearToolbar'
import { YearsListMobile } from '../components/YearsListMobile'
import { buildYearHeaderMenu } from '../components/yearMenu'
import { buildYearShortcuts } from '../components/yearShortcuts'
import type { AcademicYear, YearFormValues, YearSort } from '../types'
import { YEAR_SORT_OPTIONS } from '../types'
import { YEAR_SORT_PAIRS } from '../yearMeta'
import { selectYears } from '../yearsView'

/** Tab "Tahun & Semester" — konten YearsPage lama; judul di shell, aksi di actions row. */
export function YearsTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite, canDelete } = usePermissions()
  const [search, setSearch] = useUrlFilter('yearSearch')
  const debouncedSearch = useDebounce(search, 350)
  const [curriculum, setCurriculum] = useState<string | undefined>()
  const [onlyActive, setOnlyActive] = useState(false)
  const [onlyLocked, setOnlyLocked] = useState(false)
  const [sortBy, setSortBy] = useState<YearSort | undefined>()
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<AcademicYear | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [exportOpen, setExportOpen] = useState(false)
  const [exportScope, setExportScope] = useState<'filtered' | 'selected'>('filtered')
  const [importOpen, setImportOpen] = useState(false)
  const [recapYear, setRecapYear] = useState<AcademicYear | null>(null)

  const searchInputRef = useRef<InputRef>(null)

  // Pola StudentsPage: fetch sekali (belasan periode), filter+sort di memori
  const yearsQuery = useAcademicYears({ page: 1, pageSize: 1000 })
  const createMutation = useCreateAcademicYear()
  const updateMutation = useUpdateAcademicYear()

  // Jumlah kelas per tahun akademik — untuk kolom "Dipakai" + proteksi hapus
  const classCountsQuery = useQuery({
    queryKey: ['classes', 'count-by-year'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('classes')
        .select('academic_year_id')
        .is('deleted_at', null)
      if (error) throw error
      const counts = new Map<string, number>()
      for (const row of (data ?? []) as { academic_year_id: string | null }[]) {
        if (row.academic_year_id) counts.set(row.academic_year_id, (counts.get(row.academic_year_id) ?? 0) + 1)
      }
      return counts
    },
  })
  const classCounts = useMemo(
    () => classCountsQuery.data ?? new Map<string, number>(),
    [classCountsQuery.data],
  )

  const {
    handleDelete,
    handleSetActive,
    handleLock,
    handleUnlock,
    deleteMutation,
    setActiveMutation,
    lockMutation,
    unlockMutation,
  } = useYearItemActions({
    classCounts,
    onDeleted: (id) => setSelectedIds((prev) => prev.filter((item) => item !== id)),
  })

  const allYears = useMemo(() => yearsQuery.data?.data ?? [], [yearsQuery.data])

  const rows = useMemo(
    () =>
      selectYears(allYears, {
        search: debouncedSearch,
        curriculum,
        onlyActive,
        onlyLocked,
        sortBy,
      }),
    [allYears, debouncedSearch, curriculum, onlyActive, onlyLocked, sortBy],
  )

  const pg = useTablePagination(rows.length, { label: 'periode' })

  const paginatedRows = useMemo(
    () => rows.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [rows, pg.page, pg.pageSize],
  )

  const rowNumbers = useMemo(() => {
    const map = new Map<string, number>()
    paginatedRows.forEach((row, index) => {
      map.set(row.id, (pg.page - 1) * pg.pageSize + index + 1)
    })
    return map
  }, [paginatedRows, pg.page, pg.pageSize])

  const resetPage = pg.reset
  const clearSelection = () => setSelectedIds([])

  const {
    unlockedSelectedIds,
    lockedSelectedIds,
    usedSelectedYears,
    handleBulkLock,
    handleBulkUnlock,
    handleBulkDelete,
    bulkLockMutation,
    bulkUnlockMutation,
    bulkDeleteMutation,
  } = useYearBulkActions({ allYears, classCounts, selectedIds, clearSelection })

  const clearAllFilters = () => {
    setSearch('')
    setCurriculum(undefined)
    setOnlyActive(false)
    setOnlyLocked(false)
    setSortBy(undefined)
    clearSelection()
    resetPage()
  }

  // Chip filter aktif — bisa dihapus satu per satu
  const filterChips = useMemo<FilterChip[]>(() => {
    const chips: FilterChip[] = []
    if (debouncedSearch.trim())
      chips.push({
        key: 'search',
        label: `Cari: "${debouncedSearch.trim()}"`,
        onClear: () => {
          setSearch('')
          clearSelection()
          resetPage()
        },
      })
    if (curriculum)
      chips.push({
        key: 'curriculum',
        label: `Kurikulum: ${curriculum}`,
        onClear: () => {
          setCurriculum(undefined)
          clearSelection()
          resetPage()
        },
      })
    if (onlyActive)
      chips.push({
        key: 'onlyActive',
        label: 'Hanya aktif',
        onClear: () => {
          setOnlyActive(false)
          clearSelection()
          resetPage()
        },
      })
    if (onlyLocked)
      chips.push({
        key: 'onlyLocked',
        label: 'Hanya terkunci',
        onClear: () => {
          setOnlyLocked(false)
          clearSelection()
          resetPage()
        },
      })
    if (sortBy)
      chips.push({
        key: 'sort',
        label: `Urut: ${YEAR_SORT_OPTIONS.find((o) => o.value === sortBy)?.label ?? sortBy}`,
        onClear: () => {
          setSortBy(undefined)
          resetPage()
        },
      })
    return chips
  }, [debouncedSearch, curriculum, onlyActive, onlyLocked, sortBy, resetPage, setSearch])

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = useCallback((year: AcademicYear) => {
    setEditing(year)
    setFormOpen(true)
  }, [])

  const openExport = (scope: 'filtered' | 'selected') => {
    setExportScope(scope)
    setExportOpen(true)
  }

  const handleSubmit = (values: YearFormValues) => {
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan tahun akademik')
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => {
            message.success('Tahun akademik diperbarui')
            setFormOpen(false)
          },
          onError,
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          message.success('Tahun akademik ditambahkan')
          setFormOpen(false)
        },
        onError,
      })
    }
  }

  const isBlocked = formOpen || exportOpen || importOpen || recapYear !== null || !active
  const shortcutItems = [
    {
      keys: ['Ctrl', 'K'],
      label: 'Fokus ke search',
      group: 'Navigasi',
      icon: <SearchOutlined />,
      run: () => searchInputRef.current?.focus(),
    },
    ...buildYearShortcuts({
      canWrite,
      onToggleAdvanced: () => setShowAdvanced((v) => !v),
      onSelectAll: () => setSelectedIds(rows.map((row) => row.id)),
      onClearFilters: clearAllFilters,
      onCreate: openCreate,
      onExport: () => openExport('filtered'),
      onImport: () => setImportOpen(true),
      onRefresh: () => void yearsQuery.refetch(),
      onTogglePalette: () => shortcuts.toggle(),
    }),
  ]
  const shortcuts = useShortcuts({ items: shortcutItems, isBlocked })

  const headerMenu = buildYearHeaderMenu({
    canWrite,
    onImport: () => setImportOpen(true),
    onExport: () => openExport('filtered'),
    onRefresh: () => void yearsQuery.refetch(),
  })

  const handleTableChange: TableProps<AcademicYear>['onChange'] = (_pagination, _filters, sorter, extra) => {
    if (extra.action !== 'sort') return
    const s = Array.isArray(sorter) ? sorter[0] : sorter
    setSortBy(sortByFromTableChange(s, YEAR_SORT_PAIRS))
    resetPage()
  }

  const columns = useMemo(
    () =>
      buildYearColumns({
        canWrite,
        canDelete,
        sortBy,
        classCounts,
        page: pg.page,
        pageSize: pg.pageSize,
        actions: {
          onRecap: setRecapYear,
          onSetActive: handleSetActive,
          onLock: handleLock,
          onUnlock: handleUnlock,
          onEdit: openEdit,
          onDelete: handleDelete,
        },
        pendingSetActive: setActiveMutation.isPending ? String(setActiveMutation.variables ?? '') : null,
        pendingLock: lockMutation.isPending ? String(lockMutation.variables ?? '') : null,
        pendingUnlock: unlockMutation.isPending ? String(unlockMutation.variables ?? '') : null,
        deleting: deleteMutation.isPending,
        colors: { tertiary: token.colorTextTertiary, quaternary: token.colorTextQuaternary },
      }),
    [
      canWrite,
      canDelete,
      classCounts,
      deleteMutation.isPending,
      handleDelete,
      handleLock,
      handleSetActive,
      handleUnlock,
      lockMutation.isPending,
      lockMutation.variables,
      openEdit,
      pg.page,
      pg.pageSize,
      setActiveMutation.isPending,
      setActiveMutation.variables,
      setRecapYear,
      sortBy,
      token.colorTextQuaternary,
      token.colorTextTertiary,
      unlockMutation.isPending,
      unlockMutation.variables,
    ],
  )

  const activeCount = allYears.filter((y) => y.is_active).length
  const lockedCount = allYears.filter((y) => y.is_locked).length
  const hasFilters = Boolean(debouncedSearch.trim() || curriculum || onlyActive || onlyLocked)

  const rowSelection: TableProps<AcademicYear>['rowSelection'] = canWrite
    ? {
        selectedRowKeys: selectedIds,
        onChange: (keys) => setSelectedIds(keys.map(String)),
        preserveSelectedRowKeys: true,
        selections: [
          {
            key: 'all-filtered',
            text: `Pilih semua hasil filter (${rows.length} periode)`,
            onSelect: () => setSelectedIds(rows.map((row) => row.id)),
          },
          Table.SELECTION_INVERT,
          {
            key: 'none',
            text: 'Kosongkan pilihan',
            onSelect: () => clearSelection(),
          },
        ],
      }
    : undefined

  const emptyText = (
    <YearEmpty
      hasFilters={hasFilters}
      canWrite={canWrite}
      onReset={clearAllFilters}
      onCreate={openCreate}
      onImport={() => setImportOpen(true)}
    />
  )

  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang (R)">
        <Button
          aria-label="Muat ulang data"
          icon={<ReloadOutlined spin={yearsQuery.isFetching} />}
          onClick={() => void yearsQuery.refetch()}
        />
      </Tooltip>
      <Dropdown menu={headerMenu} trigger={['click']} placement="bottomRight" overlayStyle={{ minWidth: 240 }}>
        <Tooltip title="Menu lainnya">
          <Button aria-label="Menu lainnya" icon={<MoreOutlined />} />
        </Tooltip>
      </Dropdown>
      <Tooltip title="Shortcut keyboard (?)">
        <Button aria-label="Palet shortcut" icon={<QuestionCircleOutlined />} onClick={shortcuts.open} />
      </Tooltip>
      {canWrite && (
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Tambah
        </Button>
      )}
    </Space>,
  )

  return (
    <div>
      {tabActions}

      <YearStats
        total={allYears.length}
        active={activeCount}
        locked={lockedCount}
        loading={yearsQuery.isPending}
        error={yearsQuery.isError}
        onlyActive={onlyActive}
        onlyLocked={onlyLocked}
        onTotalClick={() => {
          setOnlyActive(false)
          setOnlyLocked(false)
          clearSelection()
          resetPage()
        }}
        onActiveClick={() => {
          setOnlyActive((v) => !v)
          setOnlyLocked(false)
          clearSelection()
          resetPage()
        }}
        onLockedClick={() => {
          setOnlyLocked((v) => !v)
          setOnlyActive(false)
          clearSelection()
          resetPage()
        }}
      />

      <Card>
        <YearToolbar
          search={search}
          onSearchChange={(value) => {
            setSearch(value)
            clearSelection()
            resetPage()
          }}
          searchInputRef={searchInputRef}
          showAdvanced={showAdvanced}
          onToggleAdvanced={() => setShowAdvanced((v) => !v)}
          advancedCount={onlyActive || onlyLocked ? 1 : 0}
          curriculum={curriculum}
          onCurriculumChange={(value) => {
            setCurriculum(value)
            clearSelection()
            resetPage()
          }}
          sortBy={sortBy}
          onSortChange={(value) => {
            setSortBy(value)
            resetPage()
          }}
          onReset={clearAllFilters}
          chips={filterChips}
        />

        {yearsQuery.isError ? (
          // Tanpa cabang ini, kegagalan query tampil sebagai "Belum ada tahun
          // akademik", sehingga pengguna mengira datanya kosong dan bisa
          // menambah periode duplikat. UI-PATTERN §10.
          <Alert
            type="error"
            showIcon
            message="Gagal memuat tahun akademik"
            description={(yearsQuery.error as Error)?.message}
            action={
              <Button size="small" onClick={() => void yearsQuery.refetch()}>
                Coba lagi
              </Button>
            }
          />
        ) : isMobile ? (
          <YearsListMobile
            rows={paginatedRows}
            loading={yearsQuery.isPending}
            canWrite={canWrite}
            canDelete={canDelete}
            hasFilters={allYears.length !== rows.length}
            classCounts={classCounts}
            sortBy={sortBy}
            onSortChange={setSortBy}
            page={pg.page}
            pageSize={pg.pageSize}
            total={rows.length}
            onPageChange={pg.setPage}
            selectedIds={selectedIds}
            onToggleSelect={(id, checked) =>
              setSelectedIds((prev) =>
                checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((item) => item !== id),
              )
            }
            numbers={rowNumbers}
            onRecap={setRecapYear}
            onSetActive={handleSetActive}
            onLock={handleLock}
            onUnlock={handleUnlock}
            onEdit={openEdit}
            onDelete={handleDelete}
            pendingSetActive={setActiveMutation.isPending ? String(setActiveMutation.variables ?? '') : null}
            pendingLock={lockMutation.isPending ? String(lockMutation.variables ?? '') : null}
            pendingUnlock={unlockMutation.isPending ? String(unlockMutation.variables ?? '') : null}
            deleting={deleteMutation.isPending}
          />
        ) : (
          <Table<AcademicYear>
            rowKey="id"
            columns={columns}
            dataSource={paginatedRows}
            loading={yearsQuery.isPending}
            onChange={handleTableChange}
            showSorterTooltip={false}
            rowSelection={rowSelection}
            locale={{ emptyText }}
            pagination={pg.pagination}
          />
        )}
      </Card>

      <ActionBar
        count={selectedIds.length}
        onClear={clearSelection}
        actions={[
          {
            key: 'export',
            label: 'Ekspor',
            icon: <ExportOutlined />,
            onClick: () => openExport('selected'),
          },
          {
            key: 'lock',
            label: 'Kunci',
            icon: <LockOutlined />,
            hidden: !canDelete || unlockedSelectedIds.length === 0,
            loading: bulkLockMutation.isPending,
            confirm: {
              title: `Kunci ${unlockedSelectedIds.length} periode terpilih?`,
              description:
                'Data rapor, absensi, nilai, dan keuangan periode terpilih tidak dapat diubah sampai dibuka kembali.',
              okText: 'Ya, Kunci',
            },
            onClick: handleBulkLock,
          },
          {
            key: 'unlock',
            label: 'Buka kunci',
            icon: <UnlockOutlined />,
            hidden: !canDelete || lockedSelectedIds.length === 0,
            loading: bulkUnlockMutation.isPending,
            confirm: {
              title: `Buka kunci ${lockedSelectedIds.length} periode terpilih?`,
              description: 'Periode terpilih akan bisa diedit lagi.',
              okText: 'Ya, Buka Kunci',
            },
            onClick: handleBulkUnlock,
          },
          {
            key: 'delete',
            label: 'Hapus',
            icon: <DeleteOutlined />,
            variant: 'danger',
            hidden: !canDelete,
            loading: bulkDeleteMutation.isPending,
            confirm:
              usedSelectedYears.length === 0
                ? {
                    title: `Hapus ${selectedIds.length} periode terpilih?`,
                    description: 'Data akan ditandai terhapus (soft delete).',
                    okText: 'Ya, Hapus',
                  }
                : undefined,
            onClick: handleBulkDelete,
          },
        ]}
      />

      <YearForm
        open={formOpen}
        year={editing}
        submitting={createMutation.isPending || updateMutation.isPending}
        onCancel={() => setFormOpen(false)}
        onSubmit={handleSubmit}
      />

      <YearExport
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        filteredRows={rows}
        allYears={allYears}
        selectedIds={selectedIds}
        defaultScope={exportScope}
      />

      <YearImport open={importOpen} onClose={() => setImportOpen(false)} existingYears={allYears} />

      <YearRecapDrawer open={recapYear !== null} year={recapYear} onClose={() => setRecapYear(null)} />

      <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />
    </div>
  )
}
