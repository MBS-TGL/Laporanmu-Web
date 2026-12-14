import { useCallback, useMemo, useState, type Key } from 'react'
import { Alert, App, Button, Card, Empty, Grid, Space, Table, Tooltip, theme } from 'antd'
import {
  DeleteOutlined,
  EditOutlined,
  ExportOutlined,
  EyeOutlined,
  ImportOutlined,
  InboxOutlined,
  PlusOutlined,
  StarOutlined,
  TeamOutlined,
  TrophyOutlined,
  UndoOutlined,
} from '@ant-design/icons'
import { ActionBar } from '../../../shared/components/ActionBar'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { StatChip } from '../../../shared/components/StatChip'
import { ExportModal, type ExportColumn } from '../../../shared/export/ExportModal'
import { StudentMultiSelect, StudentSelect } from '../../../shared/components/StudentSelect'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useSearchField, useUrlView } from '../../../shared/view/useUrlView'
import { ACHIEVEMENTS_CODEC, ACHIEVEMENTS_VIEW_PARAMS } from '../achievementsView'
import { useAcademicYearsBrief } from '../../classes/hooks'
import { useReportCardClasses } from '../../report-cards/hooks'
import {
  useAchievementRecap,
  useArchiveAchievements,
  useDeleteAchievement,
  useHardDeleteAchievements,
  useRestoreAchievements,
  useSaveAchievement,
  useSaveAchievements,
  useUpdateAchievements,
} from '../../extras/hooks'
import { AchievementModal } from '../components/AchievementModal'
import { AchievementDrawer } from '../components/AchievementDrawer'
import { AchievementCards } from '../components/AchievementCards'
import { AchievementGroupCards } from '../components/AchievementGroupCards'
import { AchievementBulkModal } from '../components/AchievementBulkModal'
import { AchievementMembersModal } from '../components/AchievementMembersModal'
import { AchievementImportModal } from '../components/AchievementImportModal'
import { AchievementToolbar } from '../components/AchievementToolbar'
import { useAchievementColumns } from '../components/useAchievementColumns'
import { useAchievementGroupColumns } from '../components/useAchievementGroupColumns'
import { achievementDuplicateKey } from '../achievementImportParse'
import { findGroup, groupAchievements, type AchievementGroup } from '../achievementGroups'
import { ACHIEVEMENT_CATEGORY_META, ACHIEVEMENT_LEVEL_LABEL } from '../achievementMeta'
import {
  ACHIEVEMENT_RECAP_LIMIT,
  fetchAchievements,
  type Achievement,
  type AchievementSharedPatch,
  type AchievementUpsert,
} from '../../extras/api'

/** Rekap prestasi lintas santri/kelas/tahun. Tab di `/students?tab=prestasi`. */
export function AchievementTab({ active }: { active: boolean }) {
  const { token } = theme.useToken()
  const { message, modal } = App.useApp()
  const screens = Grid.useBreakpoint()
  const { canWrite, canDelete } = usePermissions()

  // Filter hidup di URL (docs/UI-PATTERN.md §11). Kunci berprefiks `prestasi_`
  // agar tidak bentrok dengan tab Santri lain yang berbagi query string.
  const { view, setView } = useUrlView(ACHIEVEMENTS_CODEC, {
    ownedParams: ACHIEVEMENTS_VIEW_PARAMS,
    persistKey: 'students-achievements-view',
  })
  // Satu tulisan per event (useUrlView): patch filter selalu ikut mereset halaman.
  const applyFilter = useCallback(
    (patch: Partial<typeof view>) => setView({ ...patch, page: 1 }),
    [setView],
  )
  const { search, setSearch } = useSearchField(view.search, applyFilter)
  const clearFilters = useCallback(() => {
    setView({
      search: '',
      academicYearId: '',
      semester: '',
      classId: '',
      type: '',
      category: '',
      level: '',
      page: 1,
    })
  }, [setView])
  const academicYearId = view.academicYearId || undefined
  const semester = view.semester || undefined
  const classId = view.classId || undefined
  const achievementType = view.type || undefined
  const category = view.category || undefined
  const achievementLevel = view.level || undefined
  const grouped = view.grouped
  const archived = view.archived
  // Pilihan menyimpan scope filter-nya sendiri: begitu filter atau mode
  // tampilan berubah, pilihan lama dianggap kosong tanpa setState di effect.
  const selectionScope = [
    grouped ? 'lomba' : 'santri',
    archived ? 'arsip' : 'aktif',
    view.search,
    view.academicYearId,
    view.semester,
    view.classId,
    view.type,
    view.category,
    view.level,
  ].join('|')
  const [exportOpen, setExportOpen] = useState(false)
  const [exportScope, setExportScope] = useState<'filtered' | 'selected'>('filtered')
  const [importOpen, setImportOpen] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [studentId, setStudentId] = useState<string | undefined>()
  const [groupIds, setGroupIds] = useState<string[]>([])
  const [editing, setEditing] = useState<Achievement | null>(null)
  const [detailRow, setDetailRow] = useState<Achievement | null>(null)
  // Pilihan massal: id baris di mode per santri, key grup di mode per lomba.
  const [selection, setSelection] = useState<{ scope: string; keys: string[] }>({
    scope: selectionScope,
    keys: [],
  })
  // Target ubah massal (bisa dari ActionBar atau satu grup dari tabel).
  const [bulkRows, setBulkRows] = useState<Achievement[] | null>(null)
  const [membersKey, setMembersKey] = useState<string | null>(null)

  const selectedKeys = useMemo(
    () => (selection.scope === selectionScope ? selection.keys : []),
    [selection, selectionScope],
  )
  const setSelectedKeys = useCallback(
    (next: string[] | ((keys: string[]) => string[])) => {
      setSelection((prev) => {
        const current = prev.scope === selectionScope ? prev.keys : []
        return {
          scope: selectionScope,
          keys: typeof next === 'function' ? next(current) : next,
        }
      })
    },
    [selectionScope],
  )

  const yearsQuery = useAcademicYearsBrief()
  const classesQuery = useReportCardClasses()
  const recapQuery = useAchievementRecap(
    {
      academicYearId: academicYearId ?? null,
      semester: semester ?? null,
      classId: classId ?? null,
      achievementType: achievementType ?? null,
      category: category ?? null,
      level: achievementLevel ?? null,
      archived,
    },
    active,
  )
  const save = useSaveAchievement(studentId)
  const saveMany = useSaveAchievements()
  const remove = useDeleteAchievement()
  const archiveMany = useArchiveAchievements()
  const restoreMany = useRestoreAchievements()
  const purgeMany = useHardDeleteAchievements()
  const updateMany = useUpdateAchievements()
  const fetchedRows = useMemo(() => recapQuery.data ?? [], [recapQuery.data])
  // Pencarian teks di klien: instan, tanpa refetch, dan tidak mengubah jumlah
  // baris mentah yang dipakai untuk peringatan terpotong.
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase()
    if (!needle) return fetchedRows
    return fetchedRows.filter((row) =>
      `${row.students?.name ?? ''} ${row.students?.nis ?? ''} ${row.students?.classes?.name ?? ''} ${row.title} ${row.organizer ?? ''}`
        .toLowerCase()
        .includes(needle),
    )
  }, [fetchedRows, search])
  // Grup dari baris tersaring (tabel) dan dari baris mentah (kelola peserta).
  const groups = useMemo(() => groupAchievements(rows), [rows])
  const allGroups = useMemo(() => groupAchievements(fetchedRows), [fetchedRows])
  const selectedRows = useMemo(() => {
    if (grouped) {
      return groups.filter((group) => selectedKeys.includes(group.key)).flatMap((group) => group.rows)
    }
    const ids = new Set(selectedKeys)
    return rows.filter((row) => ids.has(row.id))
  }, [grouped, groups, rows, selectedKeys])
  const activeFilterCount = [
    search.trim(),
    view.academicYearId,
    view.semester,
    view.classId,
    view.type,
    view.category,
    view.level,
  ].filter(Boolean).length
  const hasActiveFilters = activeFilterCount > 0
  const isTruncated = fetchedRows.length >= ACHIEVEMENT_RECAP_LIMIT
  const yearOptions = useMemo(
    () => (yearsQuery.data ?? []).map((year) => ({ value: year.id, label: year.name })),
    [yearsQuery.data],
  )
  const classOptions = useMemo(
    () => (classesQuery.data ?? []).map((item) => ({ value: item.id, label: item.name })),
    [classesQuery.data],
  )

  const pageCount = grouped ? groups.length : rows.length
  const pg = useTablePagination(pageCount, {
    label: grouped ? 'lomba' : 'prestasi',
    defaultPageSize: 10,
    page: view.page,
    onPageChange: (page) => setView({ page }),
  })
  const paginatedRows = useMemo(
    () => rows.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [rows, pg.page, pg.pageSize],
  )
  const paginatedGroups = useMemo(
    () => groups.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [groups, pg.page, pg.pageSize],
  )

  const closeForm = () => {
    setFormOpen(false)
    setEditing(null)
    setStudentId(undefined)
    setGroupIds([])
  }

  const openCreate = () => {
    setStudentId(undefined)
    setGroupIds([])
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (row: Achievement) => {
    setStudentId(row.student_id)
    setGroupIds([])
    setEditing(row)
    setDetailRow(null)
    setFormOpen(true)
  }

  const archiveRow = (row: Achievement) => {
    remove.mutate(row.id, {
      onSuccess: () => {
        setDetailRow(null)
        message.success('Prestasi diarsipkan')
      },
      onError: (err: Error) => message.error(err.message || 'Gagal mengarsipkan prestasi'),
    })
  }

  const confirmArchive = (row: Achievement) => {
    modal.confirm({
      title: 'Arsipkan prestasi ini?',
      content: `${row.title} akan hilang dari rekap dan tetap tersimpan sebagai arsip.`,
      okText: 'Ya, Arsipkan',
      cancelText: 'Batal',
      onOk: () => archiveRow(row),
    })
  }

  // Tahun ajaran terkunci menolak update (termasuk soft delete), jadi aksi
  // massal dipecah per tahun agar satu baris terkunci tidak menggagalkan semua.
  const splitByYear = (rowsToSplit: Achievement[]) => {
    const byYear = new Map<string, string[]>()
    for (const row of rowsToSplit) {
      const key = row.academic_year_id ?? 'none'
      const ids = byYear.get(key) ?? []
      ids.push(row.id)
      byYear.set(key, ids)
    }
    return [...byYear.values()]
  }

  const archiveRows = async (rowsToArchive: Achievement[]) => {
    if (rowsToArchive.length === 0) return
    let archived = 0
    let failed = 0
    let failure: string | null = null
    for (const ids of splitByYear(rowsToArchive)) {
      try {
        await archiveMany.mutateAsync(ids)
        archived += ids.length
      } catch (err) {
        failed += ids.length
        failure ??= err instanceof Error ? err.message : 'Gagal mengarsipkan'
      }
    }
    if (archived > 0) {
      message.success(`${archived} prestasi diarsipkan`)
      setSelectedKeys([])
    }
    if (failed > 0) {
      message.error(`${failed} prestasi gagal diarsipkan${failure ? `: ${failure}` : ''}`)
    }
  }

  const restoreRows = async (rowsToRestore: Achievement[]) => {
    if (rowsToRestore.length === 0) return
    let restored = 0
    let failed = 0
    let failure: string | null = null
    for (const ids of splitByYear(rowsToRestore)) {
      try {
        await restoreMany.mutateAsync(ids)
        restored += ids.length
      } catch (err) {
        failed += ids.length
        failure ??= err instanceof Error ? err.message : 'Gagal memulihkan'
      }
    }
    if (restored > 0) {
      message.success(`${restored} prestasi dipulihkan`)
      setSelectedKeys([])
    }
    if (failed > 0) {
      message.error(`${failed} prestasi gagal dipulihkan${failure ? `: ${failure}` : ''}`)
    }
  }

  const confirmRestoreRow = (row: Achievement) => {
    modal.confirm({
      title: 'Pulihkan prestasi ini?',
      content: `${row.title} akan muncul lagi di rekap, detail santri, dan rapor.`,
      okText: 'Ya, Pulihkan',
      cancelText: 'Batal',
      onOk: () => void restoreRows([row]),
    })
  }

  const confirmRestoreGroup = (group: AchievementGroup) => {
    modal.confirm({
      title: `Pulihkan ${group.rows.length} prestasi ini?`,
      content: `${group.title} akan muncul lagi di rekap, detail santri, dan rapor.`,
      okText: 'Ya, Pulihkan',
      cancelText: 'Batal',
      onOk: () => void restoreRows(group.rows),
    })
  }

  const hardDeleteRows = async (rowsToDelete: Achievement[]) => {
    if (rowsToDelete.length === 0) return
    let deleted = 0
    let failed = 0
    let failure: string | null = null
    for (const ids of splitByYear(rowsToDelete)) {
      try {
        await purgeMany.mutateAsync(ids)
        deleted += ids.length
      } catch (err) {
        failed += ids.length
        failure ??= err instanceof Error ? err.message : 'Gagal menghapus'
      }
    }
    if (deleted > 0) {
      setDetailRow(null)
      message.success(`${deleted} prestasi dihapus permanen`)
      setSelectedKeys([])
    }
    if (failed > 0) {
      message.error(`${failed} prestasi gagal dihapus permanen${failure ? `: ${failure}` : ''}`)
    }
  }

  const confirmHardDeleteRow = (row: Achievement) => {
    modal.confirm({
      title: 'Hapus permanen prestasi ini?',
      content: `${row.title} akan hilang selamanya dan tidak bisa dipulihkan.`,
      okText: 'Ya, Hapus',
      okType: 'danger',
      cancelText: 'Batal',
      onOk: () => void hardDeleteRows([row]),
    })
  }

  const confirmHardDeleteGroup = (group: AchievementGroup) => {
    modal.confirm({
      title: `Hapus permanen ${group.rows.length} prestasi ini?`,
      content: `${group.title} akan hilang selamanya dan tidak bisa dipulihkan.`,
      okText: 'Ya, Hapus',
      okType: 'danger',
      cancelText: 'Batal',
      onOk: () => void hardDeleteRows(group.rows),
    })
  }

  const confirmArchiveGroup = (group: AchievementGroup) => {
    modal.confirm({
      title: `Arsipkan ${group.rows.length} prestasi ini?`,
      content: `${group.title} akan hilang dari rekap dan tetap tersimpan sebagai arsip.`,
      okText: 'Ya, Arsipkan',
      cancelText: 'Batal',
      onOk: () => void archiveRows(group.rows),
    })
  }

  const applyBulkPatch = async (patch: AchievementSharedPatch) => {
    const target = bulkRows ?? []
    let updated = 0
    let failed = 0
    let failure: string | null = null
    for (const ids of splitByYear(target)) {
      try {
        await updateMany.mutateAsync({ ids, patch })
        updated += ids.length
      } catch (err) {
        failed += ids.length
        failure ??= err instanceof Error ? err.message : 'Gagal memperbarui'
      }
    }
    setBulkRows(null)
    if (updated > 0) {
      message.success(`${updated} prestasi diperbarui`)
      setSelectedKeys([])
    }
    if (failed > 0) {
      message.error(`${failed} prestasi gagal diperbarui${failure ? `: ${failure}` : ''}`)
    }
  }

  const memberGroup = findGroup(allGroups, membersKey)

  const removeMember = (row: Achievement) => {
    remove.mutate(row.id, {
      onSuccess: () => message.success('Anggota dikeluarkan dari lomba'),
      onError: (err: Error) => message.error(err.message || 'Gagal mengeluarkan anggota'),
    })
  }

  const confirmRemoveMember = (row: Achievement) => {
    modal.confirm({
      title: 'Keluarkan santri dari lomba ini?',
      content: `${row.students?.name ?? 'Santri'} tidak lagi punya prestasi ini. Datanya tetap tersimpan sebagai arsip.`,
      okText: 'Ya, Keluarkan',
      cancelText: 'Batal',
      onOk: () => removeMember(row),
    })
  }

  const addMembers = async (group: AchievementGroup, studentIds: string[]) => {
    const existing = new Set(group.rows.map((row) => row.student_id))
    const fresh = studentIds.filter((id) => !existing.has(id))
    if (fresh.length === 0) {
      message.warning('Semua santri itu sudah menjadi anggota')
      return
    }

    try {
      // Aturan duplikat sama seperti impor: santri + nama prestasi + tanggal.
      const histories = await Promise.all(fresh.map((id) => fetchAchievements(id)))
      const skipped: string[] = []
      const payloads: AchievementUpsert[] = []
      fresh.forEach((id, index) => {
        const nextKey = achievementDuplicateKey(id, group.title, group.achievedAt)
        const duplicate = histories[index].some(
          (row) =>
            achievementDuplicateKey(row.student_id, row.title, row.achieved_at) === nextKey,
        )
        if (duplicate) {
          skipped.push(id)
          return
        }
        payloads.push({
          student_id: id,
          academic_year_id: group.academicYearId,
          semester: group.semester,
          achievement_type: group.achievementType,
          title: group.title,
          category: group.category,
          level: group.level,
          rank: group.rank,
          achieved_at: group.achievedAt,
          organizer: group.organizer,
          attachment_url: null,
          note: null,
        })
      })

      if (payloads.length === 0) {
        message.info('Semua santri terpilih sudah punya prestasi ini')
        return
      }
      await saveMany.mutateAsync(payloads)
      message.success(
        `${payloads.length} santri ditambahkan${skipped.length > 0 ? `, ${skipped.length} dilewati` : ''}`,
      )
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal menambah anggota')
    }
  }

  const groupColumns = useAchievementGroupColumns({
    page: pg.page,
    pageSize: pg.pageSize,
    canWrite,
    canDelete,
    archived,
    onRestore: confirmRestoreGroup,
    onHardDelete: confirmHardDeleteGroup,
    onEdit: (group) => setBulkRows(group.rows),
    onArchive: confirmArchiveGroup,
  })

  const columns = useAchievementColumns({
    page: pg.page,
    pageSize: pg.pageSize,
    canWrite,
    canDelete,
    archived,
    onRestore: confirmRestoreRow,
    onHardDelete: confirmHardDeleteRow,
    onDetail: setDetailRow,
    onEdit: openEdit,
    onArchive: confirmArchive,
  })

  const exportColumns: ExportColumn<Achievement>[] = [
    { header: 'NIS', value: (r) => r.students?.nis ?? '' },
    { header: 'Nama Santri', value: (r) => r.students?.name ?? '' },
    { header: 'Kelas', value: (r) => r.students?.classes?.name ?? '' },
    { header: 'Tanggal', value: (r) => r.achieved_at },
    { header: 'Kategori', value: (r) => ACHIEVEMENT_CATEGORY_META[r.category]?.label ?? r.category },
    { header: 'Tingkat', value: (r) => (r.level ? ACHIEVEMENT_LEVEL_LABEL[r.level] ?? r.level : '') },
    { header: 'Prestasi', value: (r) => r.title },
    { header: 'Peringkat', value: (r) => r.rank ?? '' },
    { header: 'Penyelenggara', value: (r) => r.organizer ?? '' },
    { header: 'Lampiran', value: (r) => r.attachment_url ?? '' },
  ]

  const toggleKey = (key: string, checked: boolean) =>
    setSelectedKeys((keys) =>
      checked ? [...keys, key] : keys.filter((item) => item !== key),
    )

  // Pilihan mengikuti mode: key grup (per lomba) atau id baris (per santri).
  const rowSelection = canWrite
    ? {
        selectedRowKeys: selectedKeys,
        onChange: (keys: Key[]) => setSelectedKeys(keys as string[]),
        selections: [
          {
            key: 'all-filtered',
            text: `Pilih semua hasil filter (${pageCount})`,
            onSelect: () =>
              setSelectedKeys(grouped ? groups.map((group) => group.key) : rows.map((row) => row.id)),
          },
          Table.SELECTION_INVERT,
          { key: 'none', text: 'Kosongkan pilihan', onSelect: () => setSelectedKeys([]) },
        ],
      }
    : undefined

  // Aksi tab di header halaman (pola Santri Aktif): utilitas dulu, aksi utama
  // terakhir. Toolbar tinggal berisi filter dan pengalih tampilan.
  const tabActions = useTabActions(
    active,
    <Space wrap>
      {canWrite && !archived && (
        <Tooltip title="Impor prestasi">
          <Button
            aria-label="Impor prestasi"
            icon={<ImportOutlined />}
            onClick={() => setImportOpen(true)}
          />
        </Tooltip>
      )}
      <Tooltip title="Ekspor rekap prestasi">
        <Button
          aria-label="Ekspor rekap prestasi"
          icon={<ExportOutlined />}
          disabled={rows.length === 0}
          onClick={() => {
            setExportScope('filtered')
            setExportOpen(true)
          }}
        />
      </Tooltip>
      {canWrite && !archived && (
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Tambah Prestasi
        </Button>
      )}
    </Space>,
  )

  const emptyNode = (
    <Empty
      image={Empty.PRESENTED_IMAGE_SIMPLE}
      description={
        archived
          ? 'Tidak ada prestasi terarsip'
          : hasActiveFilters
            ? 'Tidak ada prestasi yang cocok dengan filter'
            : 'Belum ada prestasi'
      }
    >
      {archived ? (
        <Button onClick={() => setView({ archived: false })}>Lihat prestasi aktif</Button>
      ) : hasActiveFilters ? (
        <Button onClick={clearFilters}>Reset filter</Button>
      ) : canWrite ? (
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Tambah Prestasi
        </Button>
      ) : undefined}
    </Empty>
  )

  const renderMembers = (group: AchievementGroup) => (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <span style={{ fontSize: 12, fontWeight: 600, color: token.colorTextTertiary }}>
          ANGGOTA ({group.rows.length})
        </span>
        {!archived && canWrite && (
          <Button size="small" icon={<TeamOutlined />} onClick={() => setMembersKey(group.key)}>
            Kelola peserta
          </Button>
        )}
      </div>
      {group.rows.map((row) => (
        <div
          key={row.id}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 0',
            borderTop: `1px solid ${token.colorBorderSecondary}`,
          }}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              title={row.students?.name ?? undefined}
              style={{
                fontWeight: 600,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {row.students?.name ?? '—'}
            </div>
            <div
              style={{
                fontSize: 12,
                color: token.colorTextTertiary,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {[row.students?.nis, row.students?.classes?.name].filter(Boolean).join(' · ') ||
                '—'}
            </div>
          </div>
          <Tooltip title="Lihat detail">
            <Button
              type="text"
              aria-label={`Lihat detail ${row.students?.name ?? 'santri'}`}
              icon={<EyeOutlined />}
              onClick={() => setDetailRow(row)}
            />
          </Tooltip>
          {archived ? (
            canWrite && (
              <Tooltip title="Pulihkan prestasi">
                <Button
                  type="text"
                  aria-label={`Pulihkan prestasi ${row.students?.name ?? 'santri'}`}
                  icon={<UndoOutlined />}
                  onClick={() => confirmRestoreRow(row)}
                />
              </Tooltip>
            )
          ) : (
            <>
              {canWrite && (
                <Tooltip title="Edit prestasi">
                  <Button
                    type="text"
                    aria-label={`Edit prestasi ${row.students?.name ?? 'santri'}`}
                    icon={<EditOutlined />}
                    onClick={() => openEdit(row)}
                  />
                </Tooltip>
              )}
              {canDelete && (
                <Tooltip title="Keluarkan dari lomba">
                  <Button
                    type="text"
                    danger
                    aria-label={`Keluarkan ${row.students?.name ?? 'santri'}`}
                    icon={<InboxOutlined />}
                    onClick={() => confirmRemoveMember(row)}
                  />
                </Tooltip>
              )}
            </>
          )}
        </div>
      ))}
    </div>
  )

  return (
    <div>
      {tabActions}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <StatChip
          icon={<TrophyOutlined />}
          label={archived ? 'Prestasi Terarsip' : 'Total Prestasi'}
          value={rows.length}
          color={archived ? 'slate' : 'indigo'}
          loading={recapQuery.isPending}
          error={recapQuery.isError}
        />
        <StatChip
          icon={<StarOutlined />}
          label="Santri Berprestasi"
          value={new Set(rows.map((r) => r.student_id)).size}
          color="emerald"
          loading={recapQuery.isPending}
          error={recapQuery.isError}
        />
        {grouped && (
          <StatChip
            icon={<TeamOutlined />}
            label="Total Lomba"
            value={groups.length}
            color="amber"
            loading={recapQuery.isPending}
            error={recapQuery.isError}
          />
        )}
      </div>

      <Card style={{ borderColor: token.colorBorderSecondary }}>
        <AchievementToolbar
          // `search` lokal menjaga input tetap responsif saat URL menunggu debounce.
          filters={{ ...view, search }}
          onSearchChange={setSearch}
          onFilterChange={applyFilter}
          onClearFilters={clearFilters}
          years={yearOptions}
          classes={classOptions}
          yearsLoading={yearsQuery.isPending}
          classesLoading={classesQuery.isPending}
          showAdvanced={showAdvanced}
          onToggleAdvanced={() => setShowAdvanced((value) => !value)}
          grouped={grouped}
          onToggleGrouped={(next) => setView({ grouped: next, page: 1 })}
          archived={archived}
          onToggleArchived={(next) => setView({ archived: next, page: 1 })}
        />

        {recapQuery.isError ? (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 12, borderRadius: 10 }}
            title="Gagal memuat rekap prestasi"
            description={recapQuery.error?.message ?? 'Periksa koneksi lalu coba lagi.'}
            action={
              <Button size="small" danger onClick={() => void recapQuery.refetch()}>
                Coba lagi
              </Button>
            }
          />
        ) : (
          <>
            {isTruncated && (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 12, borderRadius: 10 }}
                title={`Menampilkan ${ACHIEVEMENT_RECAP_LIMIT.toLocaleString('id')} prestasi terbaru`}
                description="Rekap dibatasi 1.000 baris. Persempit tahun ajaran, kelas, kategori, atau tingkat untuk melihat sisanya."
              />
            )}

            {archived && (
              <Alert
                type="info"
                showIcon
                style={{ marginBottom: 12, borderRadius: 10 }}
                title="Menampilkan prestasi terarsip"
                description="Pulihkan data yang dibutuhkan agar muncul lagi di rekap, detail santri, dan rapor."
              />
            )}

            {screens.md === false ? (
              grouped ? (
                <AchievementGroupCards
                  groups={paginatedGroups}
                  loading={recapQuery.isPending}
                  page={pg.page}
                  pageSize={pg.pageSize}
                  total={groups.length}
                  onPageChange={pg.setPage}
                  canWrite={canWrite}
                  canDelete={canDelete}
                  hasActiveFilters={hasActiveFilters}
                  selectedKeys={selectedKeys}
                  onToggleSelect={canWrite ? toggleKey : undefined}
                  archived={archived}
                  onRestore={confirmRestoreGroup}
                  onHardDelete={confirmHardDeleteGroup}
                  onMembers={(group) => setMembersKey(group.key)}
                  onEdit={(group) => setBulkRows(group.rows)}
                  onArchive={confirmArchiveGroup}
                  onReset={clearFilters}
                  onCreate={openCreate}
                />
              ) : (
                <AchievementCards
                  rows={paginatedRows}
                  loading={recapQuery.isPending}
                  page={pg.page}
                  pageSize={pg.pageSize}
                  total={rows.length}
                  onPageChange={pg.setPage}
                  canWrite={canWrite}
                  canDelete={canDelete}
                  hasActiveFilters={hasActiveFilters}
                  selectedIds={selectedKeys}
                  onToggleSelect={canWrite ? toggleKey : undefined}
                  archived={archived}
                  onRestore={confirmRestoreRow}
                  onHardDelete={confirmHardDeleteRow}
                  onDetail={setDetailRow}
                  onEdit={openEdit}
                  onArchive={confirmArchive}
                  onReset={clearFilters}
                  onCreate={openCreate}
                />
              )
            ) : grouped ? (
              <Table<AchievementGroup>
                rowKey="key"
                className="students-table"
                columns={groupColumns}
                dataSource={groups}
                loading={recapQuery.isPending}
                pagination={pg.pagination}
                rowSelection={rowSelection}
                showSorterTooltip={false}
                tableLayout="fixed"
                expandable={{
                  columnWidth: 40,
                  expandedRowRender: renderMembers,
                }}
                onChange={(_pagination, _filters, _sorter, extra) => {
                  if (extra.action === 'sort') pg.reset()
                }}
                locale={{ emptyText: emptyNode }}
              />
            ) : (
              <Table<Achievement>
                rowKey="id"
                className="students-table"
                columns={columns}
                dataSource={rows}
                loading={recapQuery.isPending}
                pagination={pg.pagination}
                rowSelection={rowSelection}
                showSorterTooltip={false}
                tableLayout="fixed"
                onChange={(_pagination, _filters, _sorter, extra) => {
                  if (extra.action === 'sort') pg.reset()
                }}
                locale={{ emptyText: emptyNode }}
              />
            )}
          </>
        )}
      </Card>

      <ActionBar
        count={selectedRows.length}
        onClear={() => setSelectedKeys([])}
        actions={
          archived
            ? [
                {
                  key: 'restore',
                  label: 'Pulihkan',
                  icon: <UndoOutlined />,
                  hidden: !canWrite,
                  loading: restoreMany.isPending,
                  confirm: {
                    title: `Pulihkan ${selectedRows.length} prestasi?`,
                    description:
                      'Data akan muncul lagi di rekap, detail santri, dan rapor. Tahun ajaran terkunci tetap tidak bisa dipulihkan.',
                    okText: 'Ya, Pulihkan',
                  },
                  onClick: () => void restoreRows(selectedRows),
                },
                {
                  key: 'purge',
                  label: 'Hapus',
                  icon: <DeleteOutlined />,
                  variant: 'danger',
                  hidden: !canDelete,
                  loading: purgeMany.isPending,
                  confirm: {
                    title: `Hapus permanen ${selectedRows.length} prestasi?`,
                    description: 'Data terhapus selamanya dan tidak bisa dipulihkan.',
                    okText: 'Ya, Hapus',
                  },
                  onClick: () => void hardDeleteRows(selectedRows),
                },
                {
                  key: 'export',
                  label: 'Ekspor',
                  icon: <ExportOutlined />,
                  onClick: () => {
                    setExportScope('selected')
                    setExportOpen(true)
                  },
                },
              ]
            : [
                {
                  key: 'archive',
                  label: 'Arsipkan',
                  icon: <InboxOutlined />,
                  variant: 'danger',
                  hidden: !canDelete,
                  loading: archiveMany.isPending,
                  confirm: {
                    title: `Arsipkan ${selectedRows.length} prestasi?`,
                    description:
                      'Termasuk seluruh anggota grup terpilih. Data hilang dari rekap dan tetap tersimpan sebagai arsip.',
                    okText: 'Ya, Arsipkan',
                  },
                  onClick: () => void archiveRows(selectedRows),
                },
                {
                  key: 'edit',
                  label: 'Ubah massal',
                  icon: <EditOutlined />,
                  hidden: !canWrite,
                  onClick: () => setBulkRows(selectedRows),
                },
                {
                  key: 'export',
                  label: 'Ekspor',
                  icon: <ExportOutlined />,
                  onClick: () => {
                    setExportScope('selected')
                    setExportOpen(true)
                  },
                },
              ]
        }
      />

      <AchievementImportModal open={importOpen} onClose={() => setImportOpen(false)} />

      {bulkRows && (
        <AchievementBulkModal
          rows={bulkRows}
          saving={updateMany.isPending}
          onClose={() => setBulkRows(null)}
          onSubmit={(patch) => void applyBulkPatch(patch)}
        />
      )}

      {memberGroup && (
        <AchievementMembersModal
          group={memberGroup}
          canWrite={canWrite}
          canDelete={canDelete}
          adding={saveMany.isPending}
          archiving={remove.isPending}
          onClose={() => setMembersKey(null)}
          onAdd={(ids) => void addMembers(memberGroup, ids)}
          onRemove={removeMember}
          onDetail={(row) => {
            setMembersKey(null)
            setDetailRow(row)
          }}
          onEdit={(row) => {
            setMembersKey(null)
            openEdit(row)
          }}
        />
      )}

      <ExportModal<Achievement>
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Ekspor Rekap Prestasi"
        filename="Rekap Prestasi"
        sheetName="Prestasi"
        columns={exportColumns}
        defaultScopeKey={exportScope}
        scopes={[
          {
            key: 'filtered',
            label: `Hasil filter (${rows.length})`,
            getRows: async () => rows,
          },
          {
            key: 'selected',
            label: `Terpilih (${selectedRows.length})`,
            disabled: selectedRows.length === 0,
            getRows: async () => selectedRows,
          },
        ]}
        auditTable="student_achievements"
        auditSource="OPERATIONAL"
      />

      {formOpen && (
        <AchievementModal
          saving={save.isPending || saveMany.isPending}
          initial={editing}
          onClose={closeForm}
          studentSlot={
            <StudentSelect
              value={studentId}
              onChange={setStudentId}
              initialOptions={
                editing
                  ? [
                      {
                        value: editing.student_id,
                        label: `${editing.students?.name ?? 'Santri'}${
                          editing.students?.nis ? ` (${editing.students.nis})` : ''
                        }`,
                      },
                    ]
                  : undefined
              }
              placeholder="Pilih santri untuk prestasi ini"
            />
          }
          groupSlot={
            <StudentMultiSelect
              value={groupIds}
              onChange={setGroupIds}
              maxTagCount={1}
              placeholder="Cari dan pilih anggota kelompok"
            />
          }
          groupCount={groupIds.length}
          validateSelection={(mode) => {
            if (mode === 'group') {
              return groupIds.length > 0 ? null : 'Pilih minimal satu santri untuk kelompok'
            }
            return studentId ? null : 'Pilih santri terlebih dahulu'
          }}
          onSubmit={(value, mode) => {
            const shared = {
              ...value,
              academic_year_id: editing ? editing.academic_year_id : academicYearId ?? null,
              semester: editing ? editing.semester : semester ?? null,
            }

            if (editing) {
              if (!studentId) {
                message.warning('Pilih santri terlebih dahulu')
                return
              }
              save.mutate(
                { id: editing.id, value: { ...shared, student_id: studentId } },
                {
                  onSuccess: () => {
                    message.success('Prestasi diperbarui')
                    closeForm()
                  },
                  // Sejak tahun ajaran dikunci ikut membekukan `student_achievements`,
                  // simpan bisa ditolak. Tanpa pesan, pengguna mengira tersimpan.
                  onError: (err: Error) => message.error(err.message || 'Gagal menyimpan prestasi'),
                },
              )
              return
            }

            if (mode === 'group') {
              if (groupIds.length === 0) return
              const count = groupIds.length
              saveMany.mutate(
                groupIds.map((id) => ({ ...shared, student_id: id })),
                {
                  onSuccess: () => {
                    message.success(`Prestasi dicatat untuk ${count} santri`)
                    closeForm()
                  },
                  onError: (err: Error) => message.error(err.message || 'Gagal menyimpan prestasi'),
                },
              )
              return
            }

            if (!studentId) {
              message.warning('Pilih santri terlebih dahulu')
              return
            }
            save.mutate(
              { value: { ...shared, student_id: studentId } },
              {
                onSuccess: () => {
                  message.success('Prestasi disimpan')
                  closeForm()
                },
                onError: (err: Error) => message.error(err.message || 'Gagal menyimpan prestasi'),
              },
            )
          }}
        />
      )}

      <AchievementDrawer
        achievement={detailRow}
        onClose={() => setDetailRow(null)}
        canWrite={canWrite}
        canDelete={canDelete}
        archiving={remove.isPending}
        archived={archived}
        onRestore={confirmRestoreRow}
        onHardDelete={confirmHardDeleteRow}
        onEdit={openEdit}
        onArchive={archiveRow}
      />
    </div>
  )
}
