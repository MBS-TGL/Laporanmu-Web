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
  Select,
  Space,
  Table,
  Tooltip,
  theme,
  type InputRef,
  type TableProps,
} from 'antd'
import {
  ApartmentOutlined,
  CheckCircleOutlined,
  CloseOutlined,
  DeleteOutlined,
  ExportOutlined,
  MinusCircleOutlined,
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
  useBulkDeleteRooms,
  useBulkSetRoomsActive,
  useCreateRoom,
  useDeleteRoom,
  useRooms,
  useUpdateRoom,
} from './hooks'
import { ROOMS_CODEC, ROOMS_VIEW_PARAMS, selectRooms } from './roomsView'
import { buildRoomColumns } from './components/RoomColumns'
import { RoomExport } from './components/RoomExport'
import { RoomForm } from './components/RoomForm'
import { RoomListMobile } from './components/RoomListMobile'
import type { Room, RoomFormValues } from './types'

/** Tab "Ruang KBM" — master ruangan untuk jadwal (tabel rooms). */
export function RoomsTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite, canDelete } = usePermissions()
  const { view, setView } = useUrlView(ROOMS_CODEC, { ownedParams: ROOMS_VIEW_PARAMS })
  const { search, setSearch } = useSearchField(view.search, setView, 350)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Room | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [exportOpen, setExportOpen] = useState(false)
  const [exportScope, setExportScope] = useState<'filtered' | 'selected'>('filtered')
  const searchInputRef = useRef<InputRef>(null)

  const roomsQuery = useRooms()
  const createMutation = useCreateRoom()
  const updateMutation = useUpdateRoom()
  const deleteMutation = useDeleteRoom()
  const bulkDeleteMutation = useBulkDeleteRooms()
  const activeMutation = useBulkSetRoomsActive()

  const all = useMemo(() => roomsQuery.data ?? [], [roomsQuery.data])
  const rows = useMemo(() => selectRooms(all, view), [all, view])
  const pg = useTablePagination(rows.length, { label: 'ruang' })
  const paginatedRows = useMemo(
    () => rows.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [rows, pg.page, pg.pageSize],
  )

  const clearSelection = () => setSelectedIds([])

  const clearFilters = () => {
    setSearch('')
    setView({ search: '', status: '' })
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
    if (view.status)
      chips.push({
        key: 'status',
        label: `Status: ${view.status === 'active' ? 'Aktif' : 'Nonaktif'}`,
        onClear: () => {
          setView({ status: '' })
          clearSelection()
          pg.setPage(1)
        },
      })
    return chips
  }, [search, view.status, setSearch, setView, pg])

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (room: Room) => {
    setEditing(room)
    setFormOpen(true)
  }

  const openExport = (scope: 'filtered' | 'selected') => {
    setExportScope(scope)
    setExportOpen(true)
  }

  const handleSubmit = (values: RoomFormValues) => {
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan ruang')
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => {
            message.success('Ruang diperbarui')
            setFormOpen(false)
          },
          onError,
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          message.success('Ruang ditambahkan')
          setFormOpen(false)
        },
        onError,
      })
    }
  }

  const handleDelete = (room: Room) => {
    deleteMutation
      .mutateAsync(room.id)
      .then(() => {
        message.success('Ruang dihapus')
        setSelectedIds((prev) => prev.filter((id) => id !== room.id))
      })
      .catch((err: Error) => message.error(err.message || 'Gagal menghapus'))
  }

  const handleBulkDelete = () => {
    const ids = selectedIds
    bulkDeleteMutation.mutate(ids, {
      onSuccess: () => {
        message.success(`${ids.length} ruang dihapus`)
        clearSelection()
      },
      onError: (err: Error) => message.error(err.message || 'Gagal menghapus ruang'),
    })
  }

  const setRoomsActive = (isActive: boolean) => {
    const ids = selectedIds
    activeMutation.mutate(
      { ids, isActive },
      {
        onSuccess: () => {
          message.success(`${ids.length} ruang ${isActive ? 'diaktifkan' : 'dinonaktifkan'}`)
          clearSelection()
        },
        onError: (err: Error) => message.error(err.message || 'Gagal mengubah status ruang'),
      },
    )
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
      icon: <CheckCircleOutlined />,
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
      label: 'Tambah ruang',
      group: 'Aksi',
      icon: <PlusOutlined />,
      when: canWrite,
      run: openCreate,
    },
    {
      keys: ['E'],
      label: 'Ekspor data ruang',
      group: 'Aksi',
      icon: <ExportOutlined />,
      run: () => openExport('filtered'),
    },
    {
      keys: ['R'],
      label: 'Muat ulang data',
      group: 'Tampilan',
      icon: <ReloadOutlined />,
      run: () => void roomsQuery.refetch(),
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
        label: actionMenuLabel('Ekspor Data', 'Unduh daftar ruang', ['E']),
        onClick: () => openExport('filtered'),
      },
      { type: 'divider' as const },
      {
        key: 'refresh',
        icon: <ReloadOutlined />,
        label: actionMenuLabel('Muat Ulang', 'Segarkan daftar ruang', ['R']),
        onClick: () => void roomsQuery.refetch(),
      },
    ],
  }

  const activeCount = all.filter((r) => r.is_active).length
  const hasFilters = Boolean(search.trim() || view.status)

  const columns = buildRoomColumns({
    canWrite,
    canDelete,
    page: pg.page,
    pageSize: pg.pageSize,
    deleting: deleteMutation.isPending,
    actions: { onEdit: openEdit, onDelete: handleDelete },
    colors: { tertiary: token.colorTextTertiary, quaternary: token.colorTextQuaternary },
  })

  const rowSelection: TableProps<Room>['rowSelection'] = canWrite
    ? {
        selectedRowKeys: selectedIds,
        onChange: (keys) => setSelectedIds(keys.map(String)),
        preserveSelectedRowKeys: true,
        selections: [
          {
            key: 'all-filtered',
            text: `Pilih semua hasil filter (${rows.length} ruang)`,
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

  const emptyText = hasFilters ? (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Tidak ada ruang yang cocok dengan filter">
      <Button icon={<CloseOutlined />} onClick={clearFilters}>
        Reset filter
      </Button>
    </Empty>
  ) : (
    <Empty
      image={Empty.PRESENTED_IMAGE_SIMPLE}
      description="Belum ada ruang, tambahkan kelas, lab, aula, dan lainnya"
    >
      {canWrite && (
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Tambah Ruang
        </Button>
      )}
    </Empty>
  )

  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang (R)">
        <Button
          aria-label="Muat ulang data"
          icon={<ReloadOutlined spin={roomsQuery.isFetching} />}
          onClick={() => void roomsQuery.refetch()}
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
          Tambah Ruang
        </Button>
      )}
    </Space>,
  )

  return (
    <div>
      {tabActions}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <StatChip
          icon={<ApartmentOutlined />}
          label="Total Ruang"
          value={all.length}
          color="indigo"
          loading={roomsQuery.isPending}
          error={roomsQuery.isError}
          onClick={() => {
            setView({ status: '' })
            clearSelection()
            pg.setPage(1)
          }}
        />
        <StatChip
          icon={<CheckCircleOutlined />}
          label="Aktif"
          value={activeCount}
          color="emerald"
          loading={roomsQuery.isPending}
          error={roomsQuery.isError}
          active={view.status === 'active'}
          onClick={() => {
            setView({ status: view.status === 'active' ? '' : 'active' })
            clearSelection()
            pg.setPage(1)
          }}
        />
        <StatChip
          icon={<MinusCircleOutlined />}
          label="Nonaktif"
          value={all.length - activeCount}
          color="rose"
          loading={roomsQuery.isPending}
          error={roomsQuery.isError}
          active={view.status === 'inactive'}
          hideIfZero
          onClick={() => {
            setView({ status: view.status === 'inactive' ? '' : 'inactive' })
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
            placeholder="Cari nama / kode / keterangan ruang..."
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
            placeholder="Status"
            allowClear
            style={{ flex: '1 1 0', minWidth: 130 }}
            value={view.status || undefined}
            onChange={(value) => {
              setView({ status: value ?? '' })
              clearSelection()
              pg.setPage(1)
            }}
            options={[
              { value: 'active', label: 'Aktif' },
              { value: 'inactive', label: 'Nonaktif' },
            ]}
          />
          <Button icon={<CloseOutlined />} onClick={clearFilters} style={{ marginLeft: 'auto' }}>
            Reset
          </Button>
        </div>

        <FilterChips chips={filterChips} marginTop={0} />

        {roomsQuery.isError ? (
          <Alert
            type="error"
            showIcon
            message="Gagal memuat ruang"
            description={(roomsQuery.error as Error)?.message}
            action={
              <Button size="small" onClick={() => void roomsQuery.refetch()}>
                Coba lagi
              </Button>
            }
          />
        ) : isMobile ? (
          <RoomListMobile
            rows={rows}
            loading={roomsQuery.isPending}
            emptyText={hasFilters ? 'Tidak ada ruang yang cocok dengan filter' : 'Belum ada ruang'}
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
          <Table<Room>
            rowKey="id"
            columns={columns}
            dataSource={paginatedRows}
            loading={roomsQuery.isPending}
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
            key: 'activate',
            label: 'Aktifkan',
            hidden: !canWrite,
            loading: activeMutation.isPending && activeMutation.variables?.isActive === true,
            onClick: () => setRoomsActive(true),
          },
          {
            key: 'deactivate',
            label: 'Nonaktifkan',
            hidden: !canWrite,
            loading: activeMutation.isPending && activeMutation.variables?.isActive === false,
            confirm: {
              title: `Nonaktifkan ${selectedIds.length} ruang terpilih?`,
              description: 'Ruang nonaktif tidak muncul di pilihan form jadwal. Data tetap tersimpan.',
              okText: 'Ya, Nonaktifkan',
            },
            onClick: () => setRoomsActive(false),
          },
          {
            key: 'delete',
            label: 'Hapus',
            icon: <DeleteOutlined />,
            variant: 'danger',
            hidden: !canDelete,
            loading: bulkDeleteMutation.isPending,
            confirm: {
              title: `Hapus ${selectedIds.length} ruang terpilih?`,
              description: 'Data akan ditandai terhapus (soft delete).',
              okText: 'Ya, Hapus',
            },
            onClick: handleBulkDelete,
          },
        ]}
      />

      <RoomForm
        open={formOpen}
        room={editing}
        submitting={createMutation.isPending || updateMutation.isPending}
        onCancel={() => setFormOpen(false)}
        onSubmit={handleSubmit}
      />

      <RoomExport
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        filteredRows={rows}
        allRooms={all}
        selectedIds={selectedIds}
        defaultScope={exportScope}
      />

      <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />
    </div>
  )
}
