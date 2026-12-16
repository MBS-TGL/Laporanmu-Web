import { useMemo, useRef, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Dropdown,
  Empty,
  Grid,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Tooltip,
  theme,
  type InputRef,
  type TableProps,
} from 'antd'
import {
  ClockCircleOutlined,
  CloseOutlined,
  CoffeeOutlined,
  DeleteOutlined,
  ExportOutlined,
  MoreOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import { ActionBar } from '../../../shared/components/ActionBar'
import { actionMenuLabel } from '../../../shared/components/ActionMenu'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { FilterChips, type FilterChip } from '../../../shared/components/FilterChips'
import { ShortcutsModal } from '../../../shared/components/ShortcutsModal'
import { StatChip } from '../../../shared/components/StatChip'
import { useShortcuts, type ShortcutItem } from '../../../shared/hooks/useShortcuts'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useSearchField, useUrlView } from '../../../shared/view/useUrlView'
import {
  useAcademicYears,
  useBulkDeleteTimeSlots,
  useCreateDefaultTimeSlots,
  useCreateTimeSlot,
  useDeleteTimeSlot,
  useTimeSlots,
  useUpdateTimeSlot,
} from '../hooks'
import { SLOTS_CODEC, SLOTS_VIEW_PARAMS, selectSlots } from '../slotsView'
import { buildSlotColumns } from '../components/SlotColumns'
import { SlotExport } from '../components/SlotExport'
import { SlotForm } from '../components/SlotForm'
import { SlotListMobile } from '../components/SlotListMobile'
import type { SlotFormValues, TimeSlot } from '../types'

/** Tab "Slot Jam" — kelola slot jam KBM per tahun ajaran (tabel time_slots). */
export function SlotsTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite, canDelete } = usePermissions()
  const { view, setView } = useUrlView(SLOTS_CODEC, { ownedParams: SLOTS_VIEW_PARAMS })
  const { search, setSearch } = useSearchField(view.search, setView, 350)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<TimeSlot | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [exportOpen, setExportOpen] = useState(false)
  const [exportScope, setExportScope] = useState<'filtered' | 'selected'>('filtered')
  const searchInputRef = useRef<InputRef>(null)

  // Pemilih tahun ajaran — default: periode aktif
  const yearsQuery = useAcademicYears({ page: 1, pageSize: 1000 })
  const years = useMemo(() => yearsQuery.data?.data ?? [], [yearsQuery.data])
  const activeYear = useMemo(() => years.find((y) => y.is_active) ?? years[0], [years])
  const [yearId, setYearId] = useState<string | undefined>()
  const selectedYearId = yearId ?? activeYear?.id
  const selectedYear = years.find((y) => y.id === selectedYearId)

  const slotsQuery = useTimeSlots(selectedYearId)
  const slots = useMemo(() => slotsQuery.data ?? [], [slotsQuery.data])
  const rows = useMemo(() => selectSlots(slots, view), [slots, view])
  const pg = useTablePagination(rows.length, { label: 'slot' })
  const paginatedRows = useMemo(
    () => rows.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [rows, pg.page, pg.pageSize],
  )

  const createMutation = useCreateTimeSlot(selectedYearId ?? '')
  const updateMutation = useUpdateTimeSlot()
  const deleteMutation = useDeleteTimeSlot()
  const bulkDeleteMutation = useBulkDeleteTimeSlots()
  const presetMutation = useCreateDefaultTimeSlots(selectedYearId ?? '')

  const clearSelection = () => setSelectedIds([])

  const clearFilters = () => {
    setSearch('')
    setView({ search: '', kind: '' })
    clearSelection()
    pg.setPage(1)
  }

  const filterChips = useMemo<FilterChip[]>(() => {
    const chips: FilterChip[] = []
    if (search.trim())
      chips.push({
        key: 'search',
        label: `Cari: "${search.trim()}"`,
        onClear: () => {
          setSearch('')
          setView({ search: '' })
          clearSelection()
          pg.setPage(1)
        },
      })
    if (view.kind)
      chips.push({
        key: 'kind',
        label: `Jenis: ${view.kind === 'kbm' ? 'Jam KBM' : 'Non-KBM'}`,
        onClear: () => {
          setView({ kind: '' })
          clearSelection()
          pg.setPage(1)
        },
      })
    return chips
  }, [search, view.kind, setSearch, setView, pg])

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (slot: TimeSlot) => {
    setEditing(slot)
    setFormOpen(true)
  }

  const openExport = (scope: 'filtered' | 'selected') => {
    setExportScope(scope)
    setExportOpen(true)
  }

  const handleSubmit = (values: SlotFormValues) => {
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan slot jam')
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => {
            message.success('Slot jam diperbarui')
            setFormOpen(false)
          },
          onError,
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          message.success('Slot jam ditambahkan')
          setFormOpen(false)
        },
        onError,
      })
    }
  }

  const handleDelete = (slot: TimeSlot) => {
    deleteMutation
      .mutateAsync(slot.id)
      .then(() => {
        message.success('Slot jam dihapus')
        setSelectedIds((prev) => prev.filter((id) => id !== slot.id))
      })
      .catch((err: Error) => message.error(err.message || 'Gagal menghapus'))
  }

  const handleBulkDelete = () => {
    const ids = selectedIds
    bulkDeleteMutation.mutate(ids, {
      onSuccess: () => {
        message.success(`${ids.length} slot jam dihapus`)
        clearSelection()
      },
      onError: (err: Error) => message.error(err.message || 'Gagal menghapus slot jam'),
    })
  }

  const handlePreset = () => {
    presetMutation.mutate(undefined, {
      onSuccess: (count) => message.success(`${count} slot standar dibuat`),
      onError: (err: Error) => message.error(err.message || 'Gagal membuat slot standar'),
    })
  }

  const isBlocked = formOpen || exportOpen || !active

  const shortcutItems: ShortcutItem[] = [
    {
      keys: ['Ctrl', 'K'],
      label: 'Fokus ke search',
      group: 'Navigasi',
      icon: <SearchOutlined />,
      run: () => searchInputRef.current?.focus(),
    },
    {
      keys: ['Ctrl', 'A'],
      label: 'Pilih semua hasil filter',
      group: 'Aksi',
      icon: <ClockCircleOutlined />,
      when: canWrite,
      run: () => setSelectedIds(rows.map((row) => row.id)),
    },
    {
      keys: ['Esc'],
      label: 'Tutup / clear',
      group: 'Navigasi',
      icon: <CloseOutlined />,
      run: clearFilters,
    },
    {
      keys: ['N'],
      label: 'Tambah slot',
      group: 'Aksi',
      icon: <PlusOutlined />,
      when: canWrite && Boolean(selectedYearId),
      run: openCreate,
    },
    {
      keys: ['E'],
      label: 'Ekspor data slot',
      group: 'Aksi',
      icon: <ExportOutlined />,
      run: () => openExport('filtered'),
    },
    {
      keys: ['R'],
      label: 'Muat ulang data',
      group: 'Tampilan',
      icon: <ReloadOutlined />,
      run: () => void slotsQuery.refetch(),
    },
    {
      keys: ['?'],
      label: 'Toggle palet shortcut',
      group: 'Tampilan',
      icon: <ThunderboltOutlined />,
      run: () => shortcuts.toggle(),
    },
  ]

  const shortcuts = useShortcuts({ items: shortcutItems, isBlocked })

  const headerMenu = {
    items: [
      {
        key: 'export',
        icon: <ExportOutlined />,
        label: actionMenuLabel('Ekspor Data', 'Unduh slot jam periode ini', ['E']),
        onClick: () => openExport('filtered'),
      },
      { type: 'divider' as const },
      {
        key: 'refresh',
        icon: <ReloadOutlined />,
        label: actionMenuLabel('Muat Ulang', 'Segarkan daftar slot jam', ['R']),
        onClick: () => void slotsQuery.refetch(),
      },
    ],
  }

  const kbCount = slots.filter((s) => !s.is_break).length
  const breakCount = slots.length - kbCount
  const hasFilters = Boolean(search.trim() || view.kind)

  const columns = buildSlotColumns({
    canWrite,
    canDelete,
    deleting: deleteMutation.isPending,
    actions: { onEdit: openEdit, onDelete: handleDelete },
    colors: { quaternary: token.colorTextQuaternary },
  })

  const rowSelection: TableProps<TimeSlot>['rowSelection'] = canWrite
    ? {
        selectedRowKeys: selectedIds,
        onChange: (keys) => setSelectedIds(keys.map(String)),
        preserveSelectedRowKeys: true,
        selections: [
          {
            key: 'all-filtered',
            text: `Pilih semua hasil filter (${rows.length} slot)`,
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

  const emptyText = !selectedYearId ? (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Pilih tahun ajaran terlebih dulu" />
  ) : hasFilters ? (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Tidak ada slot jam yang cocok dengan filter">
      <Button icon={<CloseOutlined />} onClick={clearFilters}>
        Reset filter
      </Button>
    </Empty>
  ) : (
    <Empty
      image={Empty.PRESENTED_IMAGE_SIMPLE}
      description="Belum ada slot jam untuk periode ini"
    >
      {canWrite && (
        <Space wrap>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Tambah Slot
          </Button>
          <Popconfirm
            title="Buat slot standar?"
            description="Sholat Dhuha sampai Sholat Ashar, 7 jam KBM (07.00-15.30). Bisa diubah setelahnya."
            okText="Buat"
            cancelText="Batal"
            onConfirm={handlePreset}
          >
            <Button icon={<ThunderboltOutlined />} loading={presetMutation.isPending}>
              Buat Preset
            </Button>
          </Popconfirm>
        </Space>
      )}
    </Empty>
  )

  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Select
        placeholder="Tahun ajaran"
        style={{ minWidth: 190 }}
        value={selectedYearId}
        onChange={(value) => {
          setYearId(value)
          clearSelection()
          pg.setPage(1)
        }}
        loading={yearsQuery.isPending}
        options={years.map((y) => ({ value: y.id, label: y.name }))}
      />
      {canWrite && slots.length === 0 && selectedYearId && (
        <Popconfirm
          title="Buat slot standar?"
          description="Sholat Dhuha sampai Sholat Ashar, 7 jam KBM (07.00-15.30). Bisa diubah setelahnya."
          okText="Buat"
          cancelText="Batal"
          onConfirm={handlePreset}
        >
          <Button icon={<ThunderboltOutlined />} loading={presetMutation.isPending}>
            Buat Preset
          </Button>
        </Popconfirm>
      )}
      <Tooltip title="Muat ulang (R)">
        <Button
          aria-label="Muat ulang data"
          icon={<ReloadOutlined spin={slotsQuery.isFetching} />}
          onClick={() => void slotsQuery.refetch()}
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
      {canWrite && selectedYearId && (
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Tambah Slot
        </Button>
      )}
    </Space>,
  )

  return (
    <div>
      {tabActions}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <StatChip
          icon={<ClockCircleOutlined />}
          label="Total Slot"
          value={slots.length}
          color="indigo"
          loading={slotsQuery.isPending}
          error={slotsQuery.isError}
          onClick={() => {
            setView({ kind: '' })
            clearSelection()
            pg.setPage(1)
          }}
        />
        <StatChip
          icon={<ClockCircleOutlined />}
          label="Jam KBM"
          value={kbCount}
          color="emerald"
          loading={slotsQuery.isPending}
          error={slotsQuery.isError}
          active={view.kind === 'kbm'}
          onClick={() => {
            setView({ kind: view.kind === 'kbm' ? '' : 'kbm' })
            clearSelection()
            pg.setPage(1)
          }}
        />
        <StatChip
          icon={<CoffeeOutlined />}
          label="Non-KBM"
          value={breakCount}
          color="amber"
          loading={slotsQuery.isPending}
          error={slotsQuery.isError}
          active={view.kind === 'non-kbm'}
          onClick={() => {
            setView({ kind: view.kind === 'non-kbm' ? '' : 'non-kbm' })
            clearSelection()
            pg.setPage(1)
          }}
        />
      </div>

      <Card>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 12,
            paddingBottom: 14,
            marginBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Input
            ref={searchInputRef}
            placeholder="Cari nama slot..."
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              clearSelection()
              pg.setPage(1)
            }}
            style={{ flex: '1 1 240px', minWidth: 200 }}
          />
          <Select
            placeholder="Jenis jam"
            allowClear
            style={{ flex: '1 1 0', minWidth: 140 }}
            value={view.kind || undefined}
            onChange={(value) => {
              setView({ kind: value ?? '' })
              clearSelection()
              pg.setPage(1)
            }}
            options={[
              { value: 'kbm', label: 'Jam KBM' },
              { value: 'non-kbm', label: 'Non-KBM' },
            ]}
          />
          <Button icon={<CloseOutlined />} onClick={clearFilters} style={{ marginLeft: 'auto' }}>
            Reset
          </Button>
        </div>

        <FilterChips chips={filterChips} marginTop={0} />

        {slotsQuery.isError ? (
          <Alert
            type="error"
            showIcon
            message="Gagal memuat slot jam"
            description={(slotsQuery.error as Error)?.message}
            action={
              <Button size="small" onClick={() => void slotsQuery.refetch()}>
                Coba lagi
              </Button>
            }
          />
        ) : isMobile ? (
          <SlotListMobile
            rows={rows}
            loading={slotsQuery.isPending}
            emptyText={
              !selectedYearId
                ? 'Pilih tahun ajaran terlebih dulu'
                : hasFilters
                  ? 'Tidak ada slot jam yang cocok dengan filter'
                  : 'Belum ada slot jam untuk periode ini'
            }
            canWrite={canWrite}
            canDelete={canDelete}
            selectedIds={selectedIds}
            onToggleSelect={(id, checked) =>
              setSelectedIds((prev) =>
                checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((item) => item !== id),
              )
            }
            page={pg.page}
            pageSize={pg.pageSize}
            onPageChange={pg.setPage}
            onEdit={openEdit}
            onDelete={handleDelete}
            deleting={deleteMutation.isPending}
          />
        ) : (
          <Table<TimeSlot>
            rowKey="id"
            columns={columns}
            dataSource={paginatedRows}
            loading={slotsQuery.isPending}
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
            key: 'delete',
            label: 'Hapus',
            icon: <DeleteOutlined />,
            variant: 'danger',
            hidden: !canDelete,
            loading: bulkDeleteMutation.isPending,
            confirm: {
              title: `Hapus ${selectedIds.length} slot jam terpilih?`,
              description: 'Data akan ditandai terhapus (soft delete).',
              okText: 'Ya, Hapus',
            },
            onClick: handleBulkDelete,
          },
        ]}
      />

      <SlotForm
        open={formOpen}
        academicYearName={selectedYear?.name}
        slot={editing}
        submitting={createMutation.isPending || updateMutation.isPending}
        onCancel={() => setFormOpen(false)}
        onSubmit={handleSubmit}
      />

      <SlotExport
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        filteredRows={rows}
        allSlots={slots}
        selectedIds={selectedIds}
        academicYearName={selectedYear?.name}
        defaultScope={exportScope}
      />

      <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />
    </div>
  )
}
