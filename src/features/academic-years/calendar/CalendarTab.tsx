import { useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Dropdown,
  Empty,
  Grid,
  Input,
  Segmented,
  Select,
  Space,
  Table,
  Tooltip,
  theme,
  type InputRef,
} from 'antd'
import {
  CalendarOutlined,
  CloseOutlined,
  ExportOutlined,
  MoreOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { actionMenuLabel } from '../../../shared/components/ActionMenu'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { FilterChips, type FilterChip } from '../../../shared/components/FilterChips'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useSearchField, useUrlView } from '../../../shared/view/useUrlView'
import { useAcademicYears } from '../hooks'
import { formatYearDate } from '../yearMeta'
import { buildCalendarColumns } from './components/CalendarColumns'
import { CalendarExport } from './components/CalendarExport'
import { CalendarListMobile } from './components/CalendarListMobile'
import { CalendarMonthView } from './components/CalendarMonthView'
import { EventModal } from './components/EventModal'
import { computeCalendarStats } from './calendarStats'
import { CALENDAR_CODEC, CALENDAR_VIEW_PARAMS } from './calendarView'
import {
  useCalendarEvents,
  useCreateCalendarEvent,
  useDeleteCalendarEvent,
  useUpdateCalendarEvent,
} from './hooks'
import type {
  CalendarEvent,
  CalendarEventCategory,
  CalendarEventFormValues,
} from './types'
import type {
  CalendarKindFilter,
  CalendarMode,
  CalendarTargetFilter,
} from './calendarView'

const KIND_OPTIONS: { label: string; value: CalendarKindFilter }[] = [
  { label: 'Semua Agenda', value: 'all' },
  { label: 'Ujian', value: 'ujian' },
  { label: 'Libur', value: 'libur' },
  { label: 'Kegiatan', value: 'kegiatan' },
]

const TARGET_OPTIONS: { label: string; value: CalendarTargetFilter }[] = [
  { label: 'Semua jenjang', value: 'ALL' },
  { label: 'Khusus SMP', value: 'SMP' },
  { label: 'Khusus SMA', value: 'SMA' },
]

const MODE_OPTIONS: { label: string; value: CalendarMode; icon: ReactNode }[] = [
  { label: 'Daftar', value: 'list', icon: <UnorderedListOutlined /> },
  { label: 'Kalender', value: 'calendar', icon: <CalendarOutlined /> },
]

function matchesKind(category: CalendarEventCategory, kind: CalendarKindFilter): boolean {
  if (kind === 'all') return true
  if (kind === 'ujian') return category === 'ujian'
  if (kind === 'libur') return category === 'libur'
  return category === 'akademik' || category === 'pondok' || category === 'umum'
}

function matchesTarget(event: CalendarEvent, target: CalendarTargetFilter): boolean {
  if (target === 'ALL') return true
  return event.target_level === 'ALL' || event.target_level === target
}

/** Tab "Kalender Akademik" — agenda, hari efektif, dan dampak ke KBM. */
export function CalendarTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite, canDelete } = usePermissions()
  const { view, setView } = useUrlView(CALENDAR_CODEC, { ownedParams: CALENDAR_VIEW_PARAMS })
  const { search, setSearch } = useSearchField(view.search, setView, 350)
  const [yearId, setYearId] = useState<string | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<CalendarEvent | null>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const searchInputRef = useRef<InputRef>(null)

  const yearsQuery = useAcademicYears({ page: 1, pageSize: 1000 })
  const years = useMemo(() => yearsQuery.data?.data ?? [], [yearsQuery.data])
  const activeYear = useMemo(() => years.find((y) => y.is_active) ?? years[0], [years])
  const selectedYearId = yearId ?? activeYear?.id
  const selectedYear = years.find((y) => y.id === selectedYearId)

  const eventsQuery = useCalendarEvents(selectedYearId, Boolean(selectedYearId))
  const allEvents = useMemo(() => eventsQuery.data ?? [], [eventsQuery.data])
  const createMutation = useCreateCalendarEvent()
  const updateMutation = useUpdateCalendarEvent()
  const deleteMutation = useDeleteCalendarEvent()

  const stats = useMemo(
    () =>
      computeCalendarStats(
        {
          start_date: selectedYear?.start_date ?? null,
          end_date: selectedYear?.end_date ?? null,
        },
        allEvents,
        view.target,
      ),
    [selectedYear?.start_date, selectedYear?.end_date, allEvents, view.target],
  )

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allEvents.filter((event) => {
      if (!matchesKind(event.category, view.kind)) return false
      if (!matchesTarget(event, view.target)) return false
      if (!q) return true
      return `${event.title} ${event.description ?? ''} ${event.location ?? ''}`
        .toLowerCase()
        .includes(q)
    })
  }, [allEvents, view.kind, view.target, search])

  const pg = useTablePagination(filteredEvents.length, { label: 'agenda', defaultPageSize: 10 })
  const paginatedEvents = useMemo(
    () => filteredEvents.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [filteredEvents, pg.page, pg.pageSize],
  )

  const hasFilters = Boolean(search.trim() || view.kind !== 'all' || view.target !== 'ALL')

  const clearFilters = () => {
    setSearch('')
    setView({ search: '', kind: 'all', target: 'ALL' })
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
          pg.setPage(1)
        },
      })
    if (view.kind !== 'all')
      chips.push({
        key: 'kind',
        label: `Jenis: ${KIND_OPTIONS.find((option) => option.value === view.kind)?.label ?? view.kind}`,
        onClear: () => {
          setView({ kind: 'all' })
          pg.setPage(1)
        },
      })
    if (view.target !== 'ALL')
      chips.push({
        key: 'target',
        label: `Jenjang: ${view.target}`,
        onClear: () => {
          setView({ target: 'ALL' })
          pg.setPage(1)
        },
      })
    return chips
  }, [search, view.kind, view.target, setSearch, setView, pg])

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (event: CalendarEvent) => {
    setEditing(event)
    setFormOpen(true)
  }

  const handleDelete = (event: CalendarEvent) => {
    deleteMutation.mutate(event.id, {
      onSuccess: () => {
        message.success('Agenda dihapus')
        setEditing((current) => (current?.id === event.id ? null : current))
      },
      onError: (err) => message.error(err.message || 'Gagal menghapus agenda'),
    })
  }

  const handleSubmit = (values: CalendarEventFormValues) => {
    if (
      selectedYear?.start_date &&
      selectedYear?.end_date &&
      (values.start_date < selectedYear.start_date || values.end_date > selectedYear.end_date)
    ) {
      message.error('Tanggal agenda harus di dalam periode tahun ajaran terpilih')
      return
    }
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan agenda')
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => {
            message.success('Agenda diperbarui')
            setFormOpen(false)
          },
          onError,
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          message.success('Agenda ditambahkan')
          setFormOpen(false)
        },
        onError,
      })
    }
  }

  const columns = buildCalendarColumns({
    canWrite,
    canDelete,
    deleting: deleteMutation.isPending,
    actions: { onEdit: openEdit, onDelete: handleDelete },
    colors: { tertiary: token.colorTextTertiary, quaternary: token.colorTextQuaternary },
  })

  const statCard = (label: string, value: string) => (
    <div
      style={{
        padding: '12px 14px',
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: 12,
        background: token.colorBgContainer,
        minWidth: 0,
      }}
    >
      <div style={{ fontSize: 12, color: token.colorTextTertiary }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700, marginTop: 2, whiteSpace: 'nowrap' }}>{value}</div>
    </div>
  )

  const emptyNode = !selectedYearId ? (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Pilih tahun ajaran terlebih dulu" />
  ) : hasFilters ? (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Tidak ada agenda yang cocok dengan filter">
      <Button icon={<CloseOutlined />} onClick={clearFilters}>
        Reset filter
      </Button>
    </Empty>
  ) : (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada agenda untuk periode ini">
      {canWrite && (
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Tambah Agenda
        </Button>
      )}
    </Empty>
  )

  const headerMenu = {
    items: [
      {
        key: 'export',
        icon: <ExportOutlined />,
        label: actionMenuLabel('Ekspor Data', 'Unduh agenda kalender', ['E']),
        onClick: () => setExportOpen(true),
      },
      { type: 'divider' as const },
      {
        key: 'refresh',
        icon: <ReloadOutlined />,
        label: actionMenuLabel('Muat Ulang', 'Segarkan agenda kalender', ['R']),
        onClick: () => void eventsQuery.refetch(),
      },
    ],
  }

  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Select
        placeholder="Tahun ajaran"
        style={{ minWidth: 190 }}
        value={selectedYearId}
        onChange={(value) => {
          setYearId(value)
          clearFilters()
        }}
        loading={yearsQuery.isPending}
        options={years.map((y) => ({ value: y.id, label: y.name }))}
      />
      <Tooltip title="Muat ulang">
        <Button
          aria-label="Muat ulang agenda"
          icon={<ReloadOutlined spin={eventsQuery.isFetching} />}
          onClick={() => void eventsQuery.refetch()}
        />
      </Tooltip>
      <Dropdown menu={headerMenu} trigger={['click']} placement="bottomRight" overlayStyle={{ minWidth: 240 }}>
        <Tooltip title="Menu lainnya">
          <Button aria-label="Menu lainnya" icon={<MoreOutlined />} />
        </Tooltip>
      </Dropdown>
      {canWrite && selectedYearId && (
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Tambah Agenda
        </Button>
      )}
    </Space>,
  )

  const periodRange =
    selectedYear?.start_date && selectedYear?.end_date
      ? `${formatYearDate(selectedYear.start_date)} - ${formatYearDate(selectedYear.end_date)}`
      : 'Periode belum diatur'
  const statsReady =
    Boolean(selectedYear) && !eventsQuery.isPending && !eventsQuery.isError && stats.totalDays > 0
  const loadingList = Boolean(selectedYearId) && (eventsQuery.isPending || yearsQuery.isPending)
  const mobileEmptyText = !selectedYearId
    ? 'Pilih tahun ajaran terlebih dulu'
    : hasFilters
      ? 'Tidak ada agenda yang cocok dengan filter'
      : 'Belum ada agenda untuk periode ini'

  return (
    <div>
      {tabActions}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: 10,
          marginBottom: 14,
        }}
      >
        {statCard('Rentang Semester', statsReady ? `${stats.totalDays} hari` : '-')}
        {statCard('Hari Efektif KBM', statsReady ? `${stats.effectiveDays} hari` : '-')}
        {statCard('Pekan Ujian', statsReady ? `${stats.examDays} hari` : '-')}
        {statCard('Libur & Ahad', statsReady ? `${stats.holidaySundayDays} hari` : '-')}
      </div>
      <div style={{ fontSize: 12, color: token.colorTextTertiary, marginBottom: 14 }}>
        {selectedYear
          ? `${selectedYear.name} · ${periodRange}${
              view.target === 'ALL' ? '' : ` · Jenjang ${view.target}`
            }`
          : 'Pilih tahun ajaran untuk melihat hari efektif.'}
      </div>

      <Card>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 10,
            paddingBottom: 14,
            marginBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Segmented
            value={view.kind}
            onChange={(value) => {
              setView({ kind: value as CalendarKindFilter })
              pg.setPage(1)
            }}
            options={KIND_OPTIONS}
          />
          <Select
            style={{ minWidth: 140 }}
            value={view.target}
            onChange={(value) => {
              setView({ target: value as CalendarTargetFilter })
              pg.setPage(1)
            }}
            options={TARGET_OPTIONS}
          />
          <Input
            ref={searchInputRef}
            placeholder="Cari agenda, lokasi, keterangan..."
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              pg.setPage(1)
            }}
            style={{ flex: '1 1 200px', minWidth: 180 }}
          />
          <Segmented
            value={view.mode}
            onChange={(value) => setView({ mode: value as CalendarMode })}
            options={MODE_OPTIONS}
          />
          {hasFilters && (
            <Button icon={<CloseOutlined />} onClick={clearFilters}>
              Reset
            </Button>
          )}
        </div>

        <FilterChips chips={filterChips} marginTop={0} />

        {yearsQuery.isError ? (
          <Alert
            type="error"
            showIcon
            message="Gagal memuat tahun ajaran"
            description={(yearsQuery.error as Error)?.message}
            action={
              <Button size="small" onClick={() => void yearsQuery.refetch()}>
                Coba lagi
              </Button>
            }
          />
        ) : eventsQuery.isError ? (
          <Alert
            type="error"
            showIcon
            message="Gagal memuat kalender akademik"
            description={(eventsQuery.error as Error)?.message}
            action={
              <Button size="small" onClick={() => void eventsQuery.refetch()}>
                Coba lagi
              </Button>
            }
          />
        ) : view.mode === 'calendar' ? (
          <CalendarMonthView events={filteredEvents} canWrite={canWrite} onEdit={openEdit} />
        ) : isMobile ? (
          <CalendarListMobile
            rows={filteredEvents}
            loading={loadingList}
            emptyText={mobileEmptyText}
            page={pg.page}
            pageSize={pg.pageSize}
            onPageChange={pg.setPage}
            canWrite={canWrite}
            canDelete={canDelete}
            deleting={deleteMutation.isPending}
            onEdit={openEdit}
            onDelete={handleDelete}
          />
        ) : (
          <Table<CalendarEvent>
            rowKey="id"
            columns={columns}
            dataSource={paginatedEvents}
            loading={loadingList}
            locale={{ emptyText: emptyNode }}
            pagination={pg.pagination}
          />
        )}
      </Card>

      <EventModal
        open={formOpen}
        event={editing}
        initialDate={
          selectedYear?.start_date && dayjs().isBefore(dayjs(selectedYear.start_date))
            ? dayjs(selectedYear.start_date)
            : selectedYear?.end_date && dayjs().isAfter(dayjs(selectedYear.end_date))
              ? dayjs(selectedYear.end_date)
              : dayjs()
        }
        submitting={createMutation.isPending || updateMutation.isPending}
        onCancel={() => setFormOpen(false)}
        onSubmit={handleSubmit}
      />

      <CalendarExport
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        filteredRows={filteredEvents}
        allRows={allEvents}
        periodName={selectedYear?.name}
      />
    </div>
  )
}
