import { useMemo, useRef, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Empty,
  Grid,
  Space,
  Table,
  Tooltip,
  theme,
  type InputRef,
  type TableProps,
} from 'antd'
import {
  ClockCircleOutlined,
  DeleteOutlined,
  DownloadOutlined,
  InboxOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
  TeamOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { hardDeleteErrorMessage } from '../../shared/api/crud'
import { ActionBar } from '../../shared/components/ActionBar'
import { ArchiveCardList } from '../../shared/components/ArchiveCardList'
import { archivedSince } from '../../shared/components/archiveCards'
import type { FilterChip } from '../../shared/components/FilterChips'
import { StatChip } from '../../shared/components/StatChip'
import { ShortcutsModal } from '../../shared/components/ShortcutsModal'
import { useTabActions } from '../../shared/components/ActionsSlot'
import { useDebounce } from '../../shared/hooks/useDebounce'
import { usePermissions } from '../../shared/hooks/useProfile'
import { useShortcuts, type ShortcutItem } from '../../shared/hooks/useShortcuts'
import { useTablePagination } from '../../shared/hooks/useTablePagination'
import { sortByFromTableChange } from '../../shared/utils/tableSort'
import { formatDisplayName } from '../../shared/utils/displayName'
import { ArchiveExport } from './components/ArchiveExport'
import { ArchiveToolbar } from './components/ArchiveToolbar'
import { buildArchiveColumns } from './components/ArchiveColumns'
import { DetailDrawer } from './components/DetailDrawer'
import {
  useArchivedStudents,
  useBulkRestoreStudents,
  useClassesBrief,
  useHardDeleteStudent,
  useHardDeleteStudentsBulk,
  useRestoreStudent,
} from './hooks'
import type { Student } from './types'

type ArchiveSort = 'date_desc' | 'date_asc' | 'name_asc' | 'name_desc'

/** Preset rentang tanggal penghapusan */
type RangeKey = 'all' | '7d' | '30d' | 'old30'

const RANGE_OPTIONS: { value: RangeKey; label: string }[] = [
  { value: 'all', label: 'Semua periode' },
  { value: '7d', label: '7 hari terakhir' },
  { value: '30d', label: '30 hari terakhir' },
  { value: 'old30', label: 'Lebih dari 30 hari' },
]

const RANGE_LABEL: Record<RangeKey, string> = {
  all: 'Semua periode',
  '7d': '7 hari terakhir',
  '30d': '30 hari terakhir',
  old30: 'Lebih dari 30 hari',
}

// Pasangan [asc, desc] per kolom — dipakai header tabel dan onChange sorter
const SORT_PAIRS = {
  name: ['name_asc', 'name_desc'],
  deleted_at: ['date_asc', 'date_desc'],
} as const

function matchesRange(deletedAt: string | null, range: RangeKey): boolean {
  if (range === 'all' || !deletedAt) return true
  const d = dayjs(deletedAt)
  if (range === '7d') return d.isAfter(dayjs().subtract(7, 'day'))
  if (range === '30d') return d.isAfter(dayjs().subtract(30, 'day'))
  return d.isBefore(dayjs().subtract(30, 'day'))
}

/** Lama hari sejak dihapus (dibulatkan ke bawah, min 0 untuk data bertanggal masa depan) */
function archiveDays(deletedAt: string | null): number | null {
  if (!deletedAt) return null
  return Math.max(0, Math.floor(dayjs().diff(dayjs(deletedAt), 'day', true)))
}

/** Daftar siswa yang sudah di-soft delete + aksi pulihkan & hapus permanen */
export function ArchivePage({ active }: { active: boolean }) {
  const { message, modal } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite, canDelete } = usePermissions()
  const [search, setSearch] = useState('')
  const [classId, setClassId] = useState<string | undefined>(undefined)
  const [range, setRange] = useState<RangeKey>('all')
  const [sortBy, setSortBy] = useState<ArchiveSort>('date_desc')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [detail, setDetail] = useState<Student | null>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const searchInputRef = useRef<InputRef>(null)

  const debouncedSearch = useDebounce(search)
  const archivedQuery = useArchivedStudents()
  const classesQuery = useClassesBrief()
  const archived = useMemo(() => archivedQuery.data ?? [], [archivedQuery.data])

  const restoreMutation = useRestoreStudent()
  const bulkRestoreMutation = useBulkRestoreStudents()
  const hardDeleteMutation = useHardDeleteStudent()
  const bulkHardDeleteMutation = useHardDeleteStudentsBulk()

  const shortcutItems: ShortcutItem[] = [
    {
      keys: ['Ctrl', 'K'],
      label: 'Fokus ke pencarian',
      group: 'Navigasi',
      icon: <SearchOutlined />,
      run: () => searchInputRef.current?.focus(),
    },
    {
      keys: ['R'],
      label: 'Muat ulang data',
      group: 'Tampilan',
      icon: <ReloadOutlined />,
      run: () => void archivedQuery.refetch(),
    },
    {
      keys: ['?'],
      label: 'Buka palet pintasan',
      group: 'Tampilan',
      icon: <ThunderboltOutlined />,
      run: () => shortcuts.toggle(),
    },
  ]

  const shortcuts = useShortcuts({ items: shortcutItems, isBlocked: !active })

  const classOptions = useMemo(
    () => (classesQuery.data ?? []).map((c) => ({ value: c.id, label: c.name })),
    [classesQuery.data],
  )
  const classNameOf = (id: string | undefined) =>
    (classesQuery.data ?? []).find((c) => c.id === id)?.name

  const rows = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    const data = archived.filter((s) => {
      if (
        q &&
        !`${s.name} ${s.registration_code} ${s.nisn ?? ''} ${s.classes?.name ?? ''}`
          .toLowerCase()
          .includes(q)
      )
        return false
      if (classId && s.class_id !== classId) return false
      return matchesRange(s.deleted_at, range)
    })

    const cmpName = (a: Student, b: Student) => a.name.localeCompare(b.name, 'id')
    const cmpDeleted = (a: Student, b: Student) =>
      (b.deleted_at ?? '').localeCompare(a.deleted_at ?? '') || cmpName(a, b)

    const comparators: Record<ArchiveSort, (a: Student, b: Student) => number> = {
      date_desc: cmpDeleted,
      date_asc: (a, b) => cmpDeleted(b, a),
      name_asc: cmpName,
      name_desc: (a, b) => cmpName(b, a),
    }
    return [...data].sort(comparators[sortBy])
  }, [archived, debouncedSearch, classId, range, sortBy])

  // Statistik retensi dihitung dari seluruh arsip, bukan hanya baris yang tampil
  const recent7Count = useMemo(
    () => archived.filter((s) => s.deleted_at && matchesRange(s.deleted_at, '7d')).length,
    [archived],
  )
  const old30 = useMemo(
    () => archived.filter((s) => s.deleted_at && matchesRange(s.deleted_at, 'old30')),
    [archived],
  )

  const pg = useTablePagination(rows.length, { defaultPageSize: 10, showSizeChanger: false, hideOnSinglePage: true })

  const paginatedRows = useMemo(
    () => rows.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [rows, pg.page, pg.pageSize],
  )
  const resetPage = pg.reset

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds])
  const allFilteredSelected = rows.length > 0 && rows.every((r) => selectedIdSet.has(r.id))
  const toggleSelectAll = () => {
    setSelectedIds(allFilteredSelected ? [] : rows.map((r) => r.id))
  }
  const selectedRows = useMemo(
    () => archived.filter((s) => selectedIdSet.has(s.id)),
    [archived, selectedIdSet],
  )

  const clearAllFilters = () => {
    setSearch('')
    setClassId(undefined)
    setRange('all')
    setSortBy('date_desc')
    setSelectedIds([])
    resetPage()
  }

  const cards = useMemo(
    () =>
      paginatedRows.map((s) => ({
        id: s.id,
        title: formatDisplayName(s.name),
        subtitle: [s.registration_code, s.nisn].filter(Boolean).join(' · ') || undefined,
        meta: archivedSince(s.deleted_at),
        fields: [
          ...(s.classes?.name ? [{ label: 'Kelas', value: s.classes.name }] : []),
          ...(s.deleted_at && archiveDays(s.deleted_at) != null
            ? [{ label: 'Lama', value: `${archiveDays(s.deleted_at)} hari` }]
            : []),
        ],
      })),
    [paginatedRows],
  )

  const handleTableChange: TableProps<Student>['onChange'] = (_pagination, _filters, sorter, extra) => {
    if (extra.action !== 'sort') return
    const s = Array.isArray(sorter) ? sorter[0] : sorter
    setSortBy(sortByFromTableChange(s, SORT_PAIRS) ?? 'date_desc')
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
          resetPage()
        },
      })
    if (classId)
      chips.push({
        key: 'class',
        label: `Kelas: ${classNameOf(classId) ?? classId}`,
        onClear: () => {
          setClassId(undefined)
          resetPage()
        },
      })
    if (range !== 'all')
      chips.push({
        key: 'range',
        label: `Diarsipkan: ${RANGE_LABEL[range]}`,
        onClear: () => {
          setRange('all')
          resetPage()
        },
      })
    return chips
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, classId, range, classesQuery.data])

  const handleRestore = (student: Student, onDone?: () => void) => {
    restoreMutation.mutate(student.id, {
      onSuccess: () => {
        message.success(`${formatDisplayName(student.name)} dipulihkan`)
        onDone?.()
      },
      onError: (err: Error) => message.error(err.message || 'Gagal memulihkan santri'),
    })
  }

  const handleHardDelete = (student: Student) => {
    hardDeleteMutation.mutate(student.id, {
      onSuccess: () => message.success(`${formatDisplayName(student.name)} dihapus permanen`),
      onError: (err: unknown) => message.error(hardDeleteErrorMessage(err)),
    })
  }

  const confirmRestore = (student: Student, onDone?: () => void) => {
    modal.confirm({
      title: 'Pulihkan santri ini?',
      content: `${formatDisplayName(student.name)} akan aktif kembali di tab Santri Aktif.`,
      okText: 'Ya, Pulihkan',
      cancelText: 'Batal',
      onOk: () => handleRestore(student, onDone),
    })
  }

  const confirmHardDelete = (student: Student) => {
    modal.confirm({
      title: 'Hapus permanen santri ini?',
      content: `${formatDisplayName(student.name)} akan dihapus permanen dari database dan tidak bisa dipulihkan lagi.`,
      okText: 'Ya, Hapus Permanen',
      okButtonProps: { danger: true },
      cancelText: 'Batal',
      onOk: () => handleHardDelete(student),
    })
  }

  const confirmHardDeleteBulk = (ids: string[], scope: string) => {
    modal.confirm({
      title: `Hapus permanen ${ids.length} santri?`,
      content: `${scope} akan dihapus permanen dari database dan tidak bisa dipulihkan lagi.`,
      okText: 'Ya, Hapus Permanen',
      okButtonProps: { danger: true },
      cancelText: 'Batal',
      onOk: () => bulkHardDelete(ids),
    })
  }

  const bulkRestore = () =>
    bulkRestoreMutation.mutate(selectedIds, {
      onSuccess: () => {
        message.success(`${selectedIds.length} santri dipulihkan`)
        setSelectedIds([])
      },
      onError: (err: Error) => message.error(err.message || 'Gagal memulihkan santri'),
    })

  const bulkHardDelete = (ids: string[]) =>
    bulkHardDeleteMutation.mutate(ids, {
      onSuccess: () => {
        message.success(`${ids.length} santri dihapus permanen`)
        setSelectedIds([])
      },
      onError: (err: unknown) => message.error(hardDeleteErrorMessage(err)),
    })

  // Aksi halaman di ujung kanan tab bar — pola AlumniPage: ikon utilitas dulu
  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang">
        <Button icon={<ReloadOutlined spin={archivedQuery.isFetching} />} onClick={() => void archivedQuery.refetch()} />
      </Tooltip>
      <Tooltip title="Ekspor arsip">
        <Button icon={<DownloadOutlined />} onClick={() => setExportOpen(true)} />
      </Tooltip>
      <Tooltip title="Shortcut keyboard (?)">
        <Button aria-label="Shortcut keyboard" icon={<QuestionCircleOutlined />} onClick={shortcuts.open} />
      </Tooltip>
    </Space>,
  )

  const columns = buildArchiveColumns({
    sortBy,
    sortPairs: SORT_PAIRS,
    onDetail: setDetail,
    onRestore: confirmRestore,
    onHardDelete: confirmHardDelete,
    restorePendingId: restoreMutation.isPending ? (restoreMutation.variables ?? null) : null,
    hardDeletePendingId: hardDeleteMutation.isPending ? (hardDeleteMutation.variables ?? null) : null,
    canDelete,
    archiveDays,
    textSecondary: token.colorTextSecondary,
    textTertiary: token.colorTextTertiary,
  })

  return (
    <div>
      {/* Judul & subtitle dirender shell StudentsPage; aksi halaman di ujung kanan tab bar */}
      {tabActions}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <StatChip
          icon={<InboxOutlined />}
          label="Total Terarsip"
          value={archived.length}
          color="indigo"
          loading={archivedQuery.isPending}
        />
        <StatChip
          icon={<ClockCircleOutlined />}
          label="Diarsipkan 7 Hari Terakhir"
          value={recent7Count}
          color="sky"
          loading={archivedQuery.isPending}
          hideIfZero
          active={range === '7d'}
          onClick={() => {
            setRange(range === '7d' ? 'all' : '7d')
            resetPage()
          }}
        />
        <StatChip
          icon={<TeamOutlined />}
          label="Lebih dari 30 Hari"
          value={old30.length}
          color="amber"
          loading={archivedQuery.isPending}
          hideIfZero
          active={range === 'old30'}
          onClick={() => {
            setRange(range === 'old30' ? 'all' : 'old30')
            resetPage()
          }}
        />
      </div>

      {archivedQuery.isError && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 12, borderRadius: 10 }}
          message="Gagal memuat arsip santri"
          description={
            <Space direction="vertical" size={4}>
              <span>{archivedQuery.error.message}</span>
              <Button size="small" icon={<ReloadOutlined />} onClick={() => void archivedQuery.refetch()}>
                Coba lagi
              </Button>
            </Space>
          }
        />
      )}

      {!archivedQuery.isError && old30.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12, borderRadius: 10 }}
          message={`${old30.length} santri terarsip lebih dari 30 hari`}
          description="Semakin lama di arsip, data semakin mudah terlewat. Pulihkan santri yang masih dibutuhkan, atau hapus permanen bila datanya sudah tidak dipakai lagi."
          action={
            <Space>
              <Button
                size="small"
                onClick={() => {
                  setRange('old30')
                  resetPage()
                }}
              >
                Tampilkan
              </Button>
              {canDelete && (
                <Button
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  loading={bulkHardDeleteMutation.isPending}
                  onClick={() =>
                    confirmHardDeleteBulk(
                      old30.map((s) => s.id),
                      'Semua santri yang terarsip lebih dari 30 hari',
                    )
                  }
                >
                  Hapus Permanen
                </Button>
              )}
            </Space>
          }
        />
      )}

      <Card>
        <ArchiveToolbar
          searchInputRef={searchInputRef}
          search={search}
          onSearch={(v) => { setSearch(v); resetPage() }}
          classId={classId}
          onClass={(v) => { setClassId(v); resetPage() }}
          classOptions={classOptions}
          range={range}
          onRange={(v) => { setRange(v); resetPage() }}
          rangeOptions={RANGE_OPTIONS}
          canWrite={canWrite}
          allFilteredSelected={allFilteredSelected}
          selectedCount={selectedIds.length}
          onToggleAll={toggleSelectAll}
          showReset={search !== '' || classId !== undefined || range !== 'all' || sortBy !== 'date_desc'}
          onReset={clearAllFilters}
          filterChips={filterChips}
        />

        {isMobile ? (
          <ArchiveCardList
            items={cards}
            loading={archivedQuery.isPending}
            emptyText={
              archived.length > 0
                ? 'Tidak ada santri yang cocok dengan filter'
                : 'Belum ada santri di arsip'
            }
            canWrite={canWrite}
            canDelete={canDelete}
            selectedIds={selectedIds}
            onSelect={setSelectedIds}
            page={pg.page}
            pageSize={pg.pageSize}
            onPageChange={pg.setPage}
            onRestore={(id) => {
              const student = archived.find((s) => s.id === id)
              if (student) confirmRestore(student)
            }}
            onHardDelete={(id) => {
              const student = archived.find((s) => s.id === id)
              if (student) confirmHardDelete(student)
            }}
            restoringId={restoreMutation.isPending ? restoreMutation.variables ?? null : null}
            deletingId={hardDeleteMutation.isPending ? hardDeleteMutation.variables ?? null : null}
          />
        ) : (
        <Table<Student>
          rowKey="id"
          columns={columns}
          dataSource={paginatedRows}
          loading={archivedQuery.isPending}
          onChange={handleTableChange}
          showSorterTooltip={false}
          scroll={{ x: 'max-content' }}
          pagination={pg.pagination}
          rowSelection={
            canWrite
              ? {
                  selectedRowKeys: selectedIds,
                  onChange: (keys) => setSelectedIds(keys as string[]),
                }
              : undefined
          }
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  archived.length > 0 ? (
                    'Tidak ada santri yang cocok dengan filter'
                  ) : (
                    <div>
                      <div>Belum ada santri di arsip</div>
                      <div style={{ fontSize: 12, color: token.colorTextTertiary }}>
                        Santri yang diarsipkan dari tab Santri Aktif akan muncul di sini
                      </div>
                    </div>
                  )
                }
              />
            ),
          }}
        />
        )}
      </Card>

      <ActionBar
        count={selectedIds.length}
        onClear={() => setSelectedIds([])}
        actions={[
          {
            key: 'restore',
            label: 'Pulihkan',
            icon: <ReloadOutlined />,
            hidden: !canWrite,
            loading: bulkRestoreMutation.isPending,
            confirm: {
              title: `Pulihkan ${selectedIds.length} santri terpilih?`,
              description: 'Semua data santri terpilih akan aktif kembali.',
              okText: 'Ya, Pulihkan',
            },
            onClick: bulkRestore,
          },
          {
            key: 'hard-delete',
            label: 'Hapus Permanen',
            icon: <DeleteOutlined />,
            variant: 'danger',
            hidden: !canDelete,
            loading: bulkHardDeleteMutation.isPending,
            onClick: () =>
              confirmHardDeleteBulk(selectedIds, 'Semua santri terpilih'),
          },
        ]}
      />

      <DetailDrawer
        open={!!detail}
        student={detail}
        onClose={() => setDetail(null)}
        notice={
          detail?.deleted_at ? (
            <Alert
              type="warning"
              showIcon
              style={{ borderRadius: 0, paddingBlock: 7, paddingInline: 22 }}
              message={
                <span style={{ fontSize: 12.5, lineHeight: 1.5 }}>
                  Terarsip sejak {dayjs(detail.deleted_at).format('DD MMM YYYY HH:mm')} ({archiveDays(detail.deleted_at)} hari). Pulihkan dulu bila ingin mengubah datanya.
                </span>
              }
              action={
                canWrite ? (
                  <Button
                    size="small"
                    loading={restoreMutation.isPending && restoreMutation.variables === detail.id}
                    onClick={() => confirmRestore(detail, () => setDetail(null))}
                  >
                    Pulihkan
                  </Button>
                ) : undefined
              }
            />
          ) : undefined
        }
      />

      <ArchiveExport
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        filteredRows={rows}
        selectedRows={selectedRows}
      />

      <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />
    </div>
  )
}
