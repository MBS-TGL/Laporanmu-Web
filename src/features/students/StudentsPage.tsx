import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { App, type InputRef, type TableProps } from 'antd'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { SearchOutlined } from '@ant-design/icons'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { useShortcuts } from '../../shared/hooks/useShortcuts'
import { usePermissions, useProfile } from '../../shared/hooks/useProfile'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { sortByFromTableChange } from '../../shared/utils/tableSort'
import {
  useBulkDeleteStudents,
  useBulkRestoreStudents,
  useBulkUpdateTags,
  useCreateStudent,
  useDeleteStudent,
  useGenerateStudentPins,
  useSaveStudentGuardians,
  useStudentTabCounts,
  useUpdateStudent,
} from './hooks'
import { useStudentColumns, SORT_PAIRS } from './components/StudentColumns'
import { useHeaderMenu } from './components/HeaderMenu'
import { StudentModals } from './components/StudentModals'
import { useStudentPageState } from './components/useStudentPageState'
import { useStudentActions } from './components/useStudentActions'
import { studentShortcuts } from './tabs/StudentShortcuts'
import { ActiveTab } from './tabs/ActiveTab'
import {
  STUDENT_GROUPS,
  STUDENT_TAB_ITEMS,
  STUDENT_TAB_LEGACY,
  STUDENT_TAB_META,
} from './studentTabs'
import { fetchStudentById } from './api'
import { BulkLabelModal } from './components/BulkLabelModal'
import { useTracerSummary } from './tracerHooks'
import type { TagMode } from './tags'
import type { Gender, MissingField, PointMode, Student, WafaMode } from './types'

// Tab non-aktif dimuat saat dibuka. Sebelumnya seluruh tab (arsip, prestasi,
// beasiswa, wali, alumni, tracer) ikut chunk /students sehingga halaman
// pertama membawa ±93 KB gz. `ActiveTab` (tab default) sengaja tetap statis:
// ia tampil langsung dan kontrak props-nya diuji sinkron.
const AchievementTab = memo(
  lazy(() => import('./tabs/AchievementTab').then((m) => ({ default: m.AchievementTab }))),
)
const ScholarshipTab = memo(
  lazy(() => import('./tabs/ScholarshipTab').then((m) => ({ default: m.ScholarshipTab }))),
)
const WaliTab = memo(lazy(() => import('./tabs/WaliTab').then((m) => ({ default: m.WaliTab }))))
const ArchivePage = memo(
  lazy(() => import('./ArchivePage').then((m) => ({ default: m.ArchivePage }))),
)
const AlumniPage = memo(lazy(() => import('./AlumniPage').then((m) => ({ default: m.AlumniPage }))))
const TracerPage = memo(lazy(() => import('./TracerPage').then((m) => ({ default: m.TracerPage }))))
const PromoteModal = lazy(() => import('./PromotePage').then((m) => ({ default: m.PromoteModal })))

function TabFallback() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }} aria-label="Memuat">
      <span className="route-spinner" />
    </div>
  )
}

/** Halaman Santri: aktif / arsip / alumni dalam satu route (?tab=), aksi kenaikan kelas = modal. */
export function StudentsPage() {
  const { role } = useProfile()
  // RLS student_guardians: hanya developer/admin/manager yang bisa baca
  const canViewWali = Boolean(role && ['developer', 'admin', 'manager'].includes(role))
  // Tab yang boleh dilihat role ini. Daftar ini juga menjadi kunci sah `?tab=`,
  // supaya tautan `?tab=guardian` dari akun tanpa izin jatuh ke tab default,
  // bukan merender panel kosong (grup "Data" sudah membuang sub itu).
  const visibleTabItems = STUDENT_TAB_ITEMS.filter((t) => t.key !== 'guardian' || canViewWali)
  const { tab, setTab } = useUrlTab('active', {
    keys: visibleTabItems.map((t) => t.key),
    legacy: STUDENT_TAB_LEGACY,
  })
  const studentGroups = STUDENT_GROUPS.map((group) => ({
    ...group,
    subs: group.subs.filter((key) => visibleTabItems.some((item) => item.key === key)),
  })).filter((group) => group.subs.length > 0)
  const studentGroup =
    studentGroups.find((group) => group.subs.includes(tab)) ?? studentGroups[0]
  // Sub yang pernah dibuka tetap ter-mount agar query dan state lokal (filter,
  // pencarian) tidak diulang tiap berpindah tab — pola AdminPage.
  const [visitedTabs, setVisitedTabs] = useState<string[]>([tab])
  if (!visitedTabs.includes(tab)) setVisitedTabs([...visitedTabs, tab])
  const [promoteOpen, setPromoteOpen] = useState(false)
  const meta = STUDENT_TAB_META[tab] ?? STUDENT_TAB_META.active
  // Host aksi di ujung kanan tab bar — diisi tiap tab via useTabActions (ActionsSlot)
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)
  const active = tab === 'active'
  const navigate = useNavigate()
  const { message } = App.useApp()

  const { canWrite, canDelete } = usePermissions()
  // Deep-link dari halaman lain (mis. ClassDrawer "Kelola santri", DetailDrawer asrama), dibaca sekali saat mount
  const [searchParams, setSearchParams] = useSearchParams()
  const searchInputRef = useRef<InputRef>(null)
  // Penutupan drawer menghapus ?student= lewat navigasi transition. Sebelum
  // transition itu commit, effect deep-link masih membaca URL lama dan akan
  // membuka ulang drawer. Flag ini mencegah reopen pada siklus tutup tersebut.
  const suppressDeepLinkRef = useRef(false)

  // State, query & memo turunan tab Santri Aktif
  const {
    search, setSearch, debouncedSearch, classId, setClassId, dormId, setDormId, tag, setTag,
    gender, setGender, status, setStatus, sortBy, setSortBy, missing, setMissing, pointMode, setPointMode,
    wafaMode, setWafaMode, setClassAndMissing,
    showAdvanced, setShowAdvanced, selectedIds, setSelectedIds, privacy, setPrivacy,
    formOpen, setFormOpen, importOpen, setImportOpen,
    resetOpen, setResetOpen, bulkPhotoOpen, setBulkPhotoOpen,
    exportOpen, setExportOpen, exportScope, setExportScope,
    moveOpen, setMoveOpen, graduateOpen, setGraduateOpen,
    waOpen, setWaOpen,
    cardStudents, setCardStudents, bulkCardOpen, setBulkCardOpen,
    labelOpen, setLabelOpen,
    scanOpen, setScanOpen, editing, setEditing, detail, setDetail,
    classesQuery, dormsQuery, statsQuery, studentsQuery,
    allStudents, isRefreshing, totalActive, isTruncated,
    selectedIdSet, selectedStudents, alreadyPinned,
    tagOptions, noPinCount, noWafaCount, rows, pg, paginatedRows, photos,
    advFilterCount, filterChips, allFilteredSelected,
    view, clearFilters, savedViews, saveViewOpen, setSaveViewOpen, saveView, removeView, applyQuery,
  } = useStudentPageState()

  const mutations = {
    create: useCreateStudent(),
    update: useUpdateStudent(),
    saveGuardians: useSaveStudentGuardians(),
    generatePins: useGenerateStudentPins(),
    remove: useDeleteStudent(),
    bulkDelete: useBulkDeleteStudents(),
    bulkRestore: useBulkRestoreStudents(),
  }
  const actions = useStudentActions({
    editing, privacy, selectedIds,
    setEditing, setPrivacy, setFormOpen, setImportOpen, setExportOpen, setExportScope, setSelectedIds, setDetail,
    mutations, studentsQuery, statsQuery,
  })

  // Label massal: tambah/hapus tag untuk semua santri terpilih.
  const bulkTags = useBulkUpdateTags()
  const applyBulkLabel = (tags: string[], mode: TagMode) => {
    bulkTags.mutate(
      { students: selectedStudents, tags, mode },
      {
        onSuccess: (count) => {
          message.success(
            count === 0 ? 'Tidak ada label yang berubah' : `${count} santri diperbarui labelnya`,
          )
          setLabelOpen(false)
        },
        onError: (err: Error) => message.error(err.message || 'Gagal memperbarui label'),
      },
    )
  }

  // Angka badge tab Riwayat. Tracer memakai ringkasan yang sama dengan
  // TracerPage (satu RPC), jadi angkanya selalu identik.
  const { archived: archivedCount, alumni: alumniCount } = useStudentTabCounts()
  const tracerSummary = useTracerSummary()
  const tracerPending = (tracerSummary.data ?? []).reduce(
    (sum, row) => sum + Number(row.unknown_count ?? 0),
    0,
  )
  const tabCounts: Record<string, number | undefined> = {
    archive: archivedCount,
    alumni: alumniCount,
    tracer: tracerPending,
  }

  // D3: Deep-link ?student= untuk membuka drawer langsung via URL yang bisa dibagikan
  const openDetail = useCallback((student: Student) => {
    suppressDeepLinkRef.current = false
    setDetail(student)
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('student', student.id)
      return next
    }, { replace: true })
  }, [setSearchParams, setDetail])

  const closeDetail = useCallback(() => {
    suppressDeepLinkRef.current = true
    setDetail(null)
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.delete('student')
      return next
    }, { replace: true })
  }, [setSearchParams, setDetail])

  // Sinkronisasi deep-link ?student= saat pertama kali data termuat
  const urlStudentId = searchParams.get('student')
  useEffect(() => {
    // URL sudah bersih: buka kembali penjagaan untuk deep-link berikutnya.
    if (!urlStudentId) {
      suppressDeepLinkRef.current = false
      return
    }
    if (suppressDeepLinkRef.current) return
    if (allStudents.length > 0 && detail?.id !== urlStudentId) {
      const found = allStudents.find((s) => s.id === urlStudentId)
      if (found) setDetail(found)
    }
  }, [urlStudentId, allStudents, detail?.id, setDetail])

  // Deep link ke santri di luar 1.000 baris pertama: daftar memory hanya memuat
  // sebagian, jadi cari satu baris lewat id. Sekali per id, kegagalan tidak
  // diulang setiap render.
  const lookedUpStudentRef = useRef<string | null>(null)
  useEffect(() => {
    if (!urlStudentId || suppressDeepLinkRef.current) return
    if (detail?.id === urlStudentId) return
    if (allStudents.some((s) => s.id === urlStudentId)) return
    if (!studentsQuery.isSuccess) return
    if (lookedUpStudentRef.current === urlStudentId) return
    lookedUpStudentRef.current = urlStudentId
    let cancelled = false
    fetchStudentById(urlStudentId)
      .then((student) => {
        if (!cancelled) setDetail(student)
      })
      .catch(() => {
        if (!cancelled) {
          message.warning('Santri pada tautan ini tidak ditemukan atau tidak bisa diakses.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [urlStudentId, allStudents, detail?.id, setDetail, studentsQuery.isSuccess, message])

  // Reset semua filter di URL sekaligus, lalu kosongkan pilihan baris.
  const clearAllFilters = () => {
    clearFilters()
    setSelectedIds([])
  }

  const toggleSelectAll = useCallback(() => {
    const filteredIdSet = new Set(rows.map((r) => r.id))
    const allSelected = rows.length > 0 && rows.every((r) => selectedIdSet.has(r.id))
    setSelectedIds(
      allSelected
        ? selectedIds.filter((id) => !filteredIdSet.has(id))
        : Array.from(new Set([...selectedIds, ...filteredIdSet])),
    )
  }, [rows, selectedIdSet, selectedIds, setSelectedIds])

  const toggleGender = useCallback((g: Gender) => {
    setGender(gender === g ? undefined : g)
  }, [gender, setGender])

  const togglePointMode = useCallback((m: PointMode) => {
    setPointMode(pointMode === m ? undefined : m)
  }, [pointMode, setPointMode])

  const toggleMissing = useCallback((m: MissingField) => {
    setMissing(missing === m ? undefined : m)
  }, [missing, setMissing])

  const toggleWafa = useCallback((m: WafaMode) => {
    setWafaMode(wafaMode === m ? undefined : m)
  }, [wafaMode, setWafaMode])

  const handleWorstClass = useCallback((id: string) => {
    setClassId(id)
  }, [setClassId])

  const handleWorstCompleteness = useCallback((id: string) => {
    setClassAndMissing(id, 'any')
  }, [setClassAndMissing])

  // -------------------------------------------------------------------------
  // Menu "Lainnya" di header
  // -------------------------------------------------------------------------

  const headerMenu = useHeaderMenu({
    canWrite,
    onImport: actions.openImport,
    onExport: () => actions.openExport('filtered'),
    onBulkPhoto: () => setBulkPhotoOpen(true),
    onWaSettings: () => navigate('/school?tab=notifications'),
    onBulkCard: () => setBulkCardOpen(true),
    onOpenPromote: () => setPromoteOpen(true),
    onResetPoints: () => setResetOpen(true),
  })

  // -------------------------------------------------------------------------
  // Shortcut keyboard (juga menjadi isi palet "?")
  // -------------------------------------------------------------------------

  const isBlocked =
    !active ||
    formOpen ||
    importOpen ||
    resetOpen ||
    bulkPhotoOpen ||
    exportOpen ||
    promoteOpen ||
    moveOpen ||
    graduateOpen ||
    waOpen ||
    scanOpen ||
    cardStudents !== null ||
    bulkCardOpen ||
    labelOpen ||
    saveViewOpen ||
    detail !== null

  const shortcutItems = [
    {
      keys: ['Ctrl', 'K'],
      label: 'Fokus ke pencarian',
      group: 'Navigasi',
      icon: <SearchOutlined />,
      run: () => searchInputRef.current?.focus(),
    },
    ...studentShortcuts({
      setShowAdvanced,
      clearAllFilters,
      toggleSelectAll,
      openExport: actions.openExport,
      openCreate: actions.openCreate,
      setImportOpen,
      setBulkPhotoOpen,
      setScanOpen,
      setBulkCardOpen,
      openWaSettings: () => navigate('/school?tab=notifications'),
      onNavigateTab: setTab,
      togglePrivacy: actions.togglePrivacy,
      handleRefresh: actions.handleRefresh,
      toggleShortcuts: () => shortcuts.toggle(),
      canWrite,
    }),
  ]

  const shortcuts = useShortcuts({ items: shortcutItems, isBlocked })

  // -------------------------------------------------------------------------
  // Kolom tabel
  // -------------------------------------------------------------------------

  const handleTableChange: TableProps<Student>['onChange'] = (_pagination, _filters, sorter, extra) => {
    if (extra.action !== 'sort') return
    const s = Array.isArray(sorter) ? sorter[0] : sorter
    setSortBy(sortByFromTableChange(s, SORT_PAIRS))
  }

  // Handler stabil: identitas baru tiap render menembus memo StudentColumns.
  const handleCard = useCallback((s: Student) => setCardStudents([s]), [setCardStudents])
  const handleTagClick = useCallback((t: string) => setTag(t), [setTag])
  const handleRetryStats = useCallback(() => void statsQuery.refetch(), [statsQuery])
  const cardActions = useMemo(
    () => ({
      onDetail: openDetail,
      onCard: handleCard,
      onEdit: actions.openEdit,
      onDelete: actions.handleDelete,
    }),
    [openDetail, handleCard, actions.openEdit, actions.handleDelete],
  )

  const columns = useStudentColumns({
    privacy,
    photos,
    sortBy,
    canWrite,
    canDelete,
    onDetail: openDetail,
    onCard: handleCard,
    onEdit: actions.openEdit,
    onDelete: actions.handleDelete,
    onTagClick: handleTagClick,
    // Kolom Status hanya berguna saat daftar memuat lebih dari satu status;
    // tab ini selalu difilter satu status lewat Segmented di toolbar.
    showStatus: rows.length > 0 && rows.some((r) => r.status !== rows[0].status),
  })

  // Subtitle tab Santri mengikuti hasil filter — jelas berapa yang sedang tampil.
  const subtitle =
    active && totalActive > 0 && rows.length !== totalActive
      ? `${rows.length} dari ${totalActive} santri aktif`
      : meta.subtitle(statsQuery.data?.total)

  return (
    <TabActionsContext.Provider value={actionsHost}>
      <ShellStagger>
        <ShellItem>
          <PageHeader
            title={meta.title}
            subtitle={subtitle}
            extra={<div ref={setActionsHost} style={{ display: 'flex', alignItems: 'center' }} />}
          />
        </ShellItem>
        <ShellItem>
          <TabBar
            variant="underline"
            idPrefix="students"
            label="Bagian data santri"
            items={studentGroups.map((group) => ({
              key: group.key,
              label: group.label,
              panelId: `students-panel-${group.subs[0]}`,
            }))}
            value={studentGroup.key}
            onChange={(groupKey) => {
              const target = studentGroups.find((group) => group.key === groupKey)
              if (target) setTab(target.subs[0])
            }}
          />
          {studentGroup.subs.length > 1 && (
            <TabBar
              variant="pill"
              idPrefix={`students-${studentGroup.key}`}
              label={`Bagian ${studentGroup.label}`}
              items={studentGroup.subs.map((key) => ({
                key,
                label: STUDENT_TAB_ITEMS.find((item) => item.key === key)?.label ?? key,
                count: tabCounts[key],
                panelId: `students-panel-${key}`,
              }))}
              value={tab}
              onChange={setTab}
            />
          )}
          {studentGroup.subs
            .filter((key) => key === tab || visitedTabs.includes(key))
            .map((key) => (
              <div
                key={key}
                role="tabpanel"
                id={`students-panel-${key}`}
                aria-labelledby={
                  studentGroup.subs.length > 1
                    ? `students-${studentGroup.key}-tab-${key}`
                    : `students-tab-${studentGroup.key}`
                }
                hidden={key !== tab}
                tabIndex={0}
              >
                <Suspense fallback={<TabFallback />}>
                {key === 'active' ? (
                  <ActiveTab
                    active={active}
                    studentsQuery={studentsQuery}
                    stats={statsQuery.data}
                    statsPending={statsQuery.isPending}
                    statsError={statsQuery.isError}
                    onRetryStats={handleRetryStats}
                    isRefreshing={isRefreshing}
                    shortcuts={shortcuts}
                    headerMenu={headerMenu}
                    columns={columns}
                    classesQuery={classesQuery}
                    dormsQuery={dormsQuery}
                    pagination={pg.pagination}
                    privacy={privacy}
                    searchInputRef={searchInputRef}
                    allStudents={allStudents}
                    rows={rows}
                    paginatedRows={paginatedRows}
                    totalActive={totalActive}
                    isTruncated={isTruncated}
                    canWrite={canWrite}
                    canDelete={canDelete}
                    noPinCount={noPinCount}
                    noWafaCount={noWafaCount}
                    setCardStudents={setCardStudents}
                    setMoveOpen={setMoveOpen}
                    setGraduateOpen={setGraduateOpen}
                    setWaOpen={setWaOpen}
                    setScanOpen={setScanOpen}
                    bulkDeleteMutation={actions.mutations.bulkDelete}
                    generatePinsMutation={actions.mutations.generatePins}
                    filters={{ search, setSearch, status, setStatus, gender, setGender, classId, setClassId, dormId, setDormId, tag, setTag, sortBy, setSortBy, missing, setMissing, pointMode, setPointMode, wafaMode, setWafaMode, showAdvanced, setShowAdvanced, clearAllFilters, advFilterCount, filterChips, tagOptions }}
                    views={{ view, savedViews, setSaveViewOpen, applyQuery, removeView }}
                    selection={{ selectedIds, setSelectedIds, selectedStudents, selectedIdSet, alreadyPinned, toggleSelectAll, allFilteredSelected }}
                    actions={{ togglePrivacy: actions.togglePrivacy, toggleGender, togglePointMode, toggleMissing, toggleWafa, handleWorstClass, handleWorstCompleteness, handleRefresh: actions.handleRefresh, handleTableChange, openCreate: actions.openCreate, openImport: actions.openImport, openExport: actions.openExport, bulkArchive: actions.bulkArchive, bulkGeneratePins: actions.bulkGeneratePins, openLabel: () => setLabelOpen(true), cardActions }}
                  />
                ) : key === 'archive' ? (
                  <ArchivePage active={tab === 'archive'} />
                ) : key === 'achievement' ? (
                  <AchievementTab active={tab === 'achievement'} />
                ) : key === 'scholarship' ? (
                  <ScholarshipTab />
                ) : key === 'tracer' ? (
                  <TracerPage active={tab === 'tracer'} />
                ) : key === 'guardian' ? (
                  <WaliTab active={tab === 'guardian'} />
                ) : (
                  <AlumniPage active={tab === 'alumni'} />
                )}
                </Suspense>
              </div>
            ))}
        </ShellItem>
      </ShellStagger>

      <StudentModals
        form={{ formOpen, setFormOpen, editing, submitting: actions.mutations.create.isPending || actions.mutations.update.isPending, onSubmit: actions.handleSubmit }}
        modals={{ importOpen, setImportOpen, exportOpen, setExportOpen, exportFilters: { search: debouncedSearch || undefined, classId, gender, status: status || undefined, sortBy, missing, pointMode }, selectedIds, setSelectedIds, exportScope, filteredCount: rows.length, moveOpen, setMoveOpen, graduateOpen, setGraduateOpen, waOpen, setWaOpen, selectedStudents, classes: classesQuery.data ?? [], cardStudents, setCardStudents, bulkCardOpen, setBulkCardOpen, allStudents, rows, resetOpen, setResetOpen, classId, bulkPhotoOpen, setBulkPhotoOpen, scanOpen, setScanOpen }}
        profile={{ openDetail, detail, privacy, closeDetail, openEdit: actions.openEdit, shortcuts }}
        views={{ view, savedViews, saveViewOpen, setSaveViewOpen, onSaveView: saveView }}
      />

      <BulkLabelModal
        open={labelOpen}
        onClose={() => setLabelOpen(false)}
        selected={selectedStudents}
        tagOptions={tagOptions}
        saving={bulkTags.isPending}
        onApply={applyBulkLabel}
      />

      {promoteOpen && (
        <Suspense fallback={null}>
          <PromoteModal open={promoteOpen} onClose={() => setPromoteOpen(false)} />
        </Suspense>
      )}
    </TabActionsContext.Provider>
  )
}
