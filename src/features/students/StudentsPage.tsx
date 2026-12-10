import { useCallback, useEffect, useRef, useState } from 'react'
import { type InputRef, type TableProps } from 'antd'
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
  useCreateStudent,
  useDeleteStudent,
  useGenerateStudentPins,
  useSaveStudentGuardians,
  useUpdateStudent,
} from './hooks'
import { useStudentColumns, SORT_PAIRS } from './components/StudentColumns'
import { useHeaderMenu } from './components/HeaderMenu'
import { StudentModals } from './components/StudentModals'
import { useStudentPageState } from './components/useStudentPageState'
import { useStudentActions } from './components/useStudentActions'
import { ActiveTab } from './tabs/ActiveTab'
import { AchievementTab } from './tabs/AchievementTab'
import { ScholarshipTab } from './tabs/ScholarshipTab'
import { studentShortcuts } from './tabs/StudentShortcuts'
import { WaliTab } from './tabs/WaliTab'
import { ArchivePage } from './ArchivePage'
import { AlumniPage } from './AlumniPage'
import { TracerPage } from './TracerPage'
import { PromoteModal } from './PromotePage'
import type { Gender, MissingField, PointMode, Student, WafaMode } from './types'

// ─── Shell: satu halaman Santri bertab (pola ?tab= — SKILLS.md §Skill 2) ─────
const STUDENT_TAB_ITEMS = [
  { key: 'active', label: 'Santri Aktif' },
  { key: 'achievement', label: 'Rekap Prestasi' },
  { key: 'scholarship', label: 'Beasiswa' },
  { key: 'archive', label: 'Arsip' },
  { key: 'alumni', label: 'Alumni' },
  { key: 'tracer', label: 'Tracer' },
  { key: 'guardian', label: 'Hub Wali' },
]

/**
 * Dua tingkat: data yang dibaca harian vs riwayat. Enam tab sejajar membuat
 * "Hub Wali" dan "Tracer" terasa sederajat dengan "Santri Aktif"
 * (docs/UI-PATTERN.md §1a). Key `?tab=` tetap key sub.
 */
const STUDENT_GROUPS: { key: string; label: string; subs: string[] }[] = [
  { key: 'data', label: 'Data', subs: ['active', 'achievement', 'scholarship', 'guardian'] },
  { key: 'history', label: 'Riwayat', subs: ['archive', 'alumni', 'tracer'] },
]
const STUDENT_TAB_META: Record<string, { title: string; subtitle: (total?: number) => string }> = {
  active: {
    title: 'Santri',
    subtitle: (total) => `Kelola ${total ?? '…'} santri aktif`,
  },
  achievement: {
    title: 'Rekap Prestasi',
    subtitle: () => 'Lomba, beasiswa, dan penghargaan lintas santri',
  },
  scholarship: {
    title: 'Beasiswa',
    subtitle: () => 'Sumber, nominal, dan masa berlaku beasiswa santri',
  },
  archive: {
    title: 'Arsip Santri',
    subtitle: () => 'Pulihkan santri yang sudah diarsipkan',
  },
  alumni: {
    title: 'Alumni',
    subtitle: () => 'Jejak santri lulus, riwayat poin, rapor, dan log',
  },
  tracer: {
    title: 'Tracer Alumni',
    subtitle: () => 'Kegiatan alumni setelah lulus: kuliah, kerja, atau wirausaha',
  },
  guardian: {
    title: 'Hub Wali',
    subtitle: () => 'Rekap ayah, ibu, dan wali per keluarga',
  },
}

/** Halaman Santri: aktif / arsip / alumni dalam satu route (?tab=), aksi kenaikan kelas = modal. */
export function StudentsPage() {
  const { tab, setTab } = useUrlTab('active', {
    keys: STUDENT_TAB_ITEMS.map((t) => t.key),
    legacy: { aktif: 'active', arsip: 'archive', wali: 'guardian', prestasi: 'achievement' },
  })
  const { role } = useProfile()
  // RLS student_guardians: hanya developer/admin/manager yang bisa baca
  const canViewWali = Boolean(role && ['developer', 'admin', 'manager'].includes(role))
  // Tab yang boleh dilihat role ini. Grup tanpa sub yang berhak disembunyikan.
  const visibleTabItems = STUDENT_TAB_ITEMS.filter((t) => t.key !== 'guardian' || canViewWali)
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

  const columns = useStudentColumns({
    privacy,
    photos,
    sortBy,
    canWrite,
    canDelete,
    onDetail: openDetail,
    onCard: (s) => setCardStudents([s]),
    onEdit: actions.openEdit,
    onDelete: actions.handleDelete,
    onTagClick: (t) => setTag(t),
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
                {key === 'active' ? (
                  <ActiveTab
                    active={active}
                    studentsQuery={studentsQuery}
                    stats={statsQuery.data}
                    statsPending={statsQuery.isPending}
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
                    actions={{ togglePrivacy: actions.togglePrivacy, toggleGender, togglePointMode, toggleMissing, toggleWafa, handleWorstClass, handleWorstCompleteness, handleRefresh: actions.handleRefresh, handleTableChange, openCreate: actions.openCreate, openImport: actions.openImport, openExport: actions.openExport, bulkArchive: actions.bulkArchive, bulkGeneratePins: actions.bulkGeneratePins, cardActions: { onDetail: openDetail, onCard: (s: Student) => setCardStudents([s]), onEdit: actions.openEdit, onDelete: actions.handleDelete } }}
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

      <PromoteModal open={promoteOpen} onClose={() => setPromoteOpen(false)} />
    </TabActionsContext.Provider>
  )
}
