import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LoadingBlock } from '../../shared/components/LoadingBlock'
import {
  App,
  Button,
  Card,
  Dropdown,
  Empty,
  Grid,
  Input,
  Pagination,
  Popconfirm,
  Progress,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
  theme,
  type InputRef,
  type TableColumnsType,
} from 'antd'
import {
  AppstoreOutlined,
  ApartmentOutlined,
  CheckCircleOutlined,
  DeploymentUnitOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  EyeOutlined,
  FileExcelOutlined,
  FileTextOutlined,
  ImportOutlined,
  MoreOutlined,
  PlusOutlined,
  PrinterOutlined,
  QuestionCircleOutlined,
  RestOutlined,
  SearchOutlined,
  TableOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import { useLocation } from 'react-router-dom'
import dayjs from 'dayjs'
import Papa from 'papaparse'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { StatusTag } from '../../shared/components/StatusTag'
import { StatChip } from '../../shared/components/StatChip'
import { FilterChips, type FilterChip } from '../../shared/components/FilterChips'
import { ShortcutsModal } from '../../shared/components/ShortcutsModal'
import { actionMenuLabel } from '../../shared/components/ActionMenu'
import { usePermissions } from '../../shared/hooks/useProfile'
import { useShortcuts, type ShortcutItem } from '../../shared/hooks/useShortcuts'
import { useTablePagination } from '../../shared/hooks/useTablePagination'
import { formatDisplayName } from '../../shared/utils/displayName'
import { useUrlView, useSearchField } from '../../shared/view/useUrlView'
import { DORM_CODEC, DORM_VIEW_PARAMS } from './dormView'
import {
  fetchDormResidentIds,
  downloadDormsXlsx,
  downloadPlacementsXlsx,
  type DormExportRow,
} from './api'
import { usePlacementsExport } from './hooks'
import {
  useAssignStudents,
  useCreateDorm,
  useDeleteDorm,
  useDormOccupancy,
  useDormLeaders,
  useDorms,
  useMusyrifBrief,
  useSetDormRoles,
  useUpdateDorm,
} from './hooks'
import { DormForm } from './components/DormForm'
import { AssignModal } from './components/AssignModal'
import { DetailDrawer } from './components/DetailDrawer'
// Tab non-default dimuat saat dibuka; kamar (default) tetap statis.
const TabHistory = lazy(() =>
  import('./components/TabHistory').then((m) => ({ default: m.TabHistory })),
)
const TabInspections = lazy(() =>
  import('./components/TabInspections').then((m) => ({ default: m.TabInspections })),
)
const TabPiket = lazy(() =>
  import('./components/TabPiket').then((m) => ({ default: m.TabPiket })),
)
const TabPlacements = lazy(() =>
  import('./components/TabPlacements').then((m) => ({ default: m.TabPlacements })),
)

import { BoardView } from './components/BoardView'
import { DormListMobile } from './components/DormListMobile'
import { ImportModal } from './components/ImportModal'
import { DistributeModal } from './components/DistributeModal'
import { PlaceModal } from './components/PlaceModal'
import { PrintModal } from './components/PrintModal'
import {
  GENDER_COLOR,
  GENDER_LABEL,
  GENDER_OPTIONS,
  occupancyStroke,
  STATUS_META,
  STATUS_OPTIONS,
} from './meta'
import type { Dorm, DormFormValues, DormGender, DormRole, DormStatus } from './types'

// ------------------------------------------------------------
// Persistensi mode tampilan (pola versi-key ala Sidebar)
// ------------------------------------------------------------
const VIEW_KEY = 'dorms-view-v1'
type ViewMode = 'tabel' | 'papan'
function loadView(): ViewMode {
  try {
    return localStorage.getItem(VIEW_KEY) === 'papan' ? 'papan' : 'tabel'
  } catch {
    return 'tabel'
  }
}

interface AssignState {
  studentIds: string[]
  fixedDormId?: string
}

export function DormsPage() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite, canDelete } = usePermissions()

  // ------------------------------------------------------------
  // Filter — dihitung di KLIEN (data kamar ≤200 baris, satu fetch).
  // Disimpan di URL lewat useUrlView: refresh dan tautan yang dibagikan
  // menghasilkan daftar yang sama, dan filter tidak hilang saat pindah halaman.
  // ------------------------------------------------------------
  const { view: dormView, setView: setDormView, clearView: clearDormView } = useUrlView(DORM_CODEC, {
    persistKey: 'dorms_view',
    ownedParams: DORM_VIEW_PARAMS,
  })
  const { search, setSearch: setSearchRaw } = useSearchField(dormView.search, setDormView)
  const setSearch = useCallback((next: string) => setSearchRaw(next), [setSearchRaw])
  const gender = dormView.gender || undefined
  const status = dormView.status || undefined
  const musyrifId = dormView.musyrif || undefined
  const showPenuhOnly = dormView.penuh
  const showTersediaOnly = dormView.tersedia
  // Tab aktif hidup di URL bersama filter: refresh dan tautan mengembalikan
  // tab yang sama, bukan selalu jatuh ke "Kamar".
  const dormTab = dormView.tab
  const setDormTab = useCallback(
    (next: string) => {
      const value = (['rooms', 'penempatan', 'inspeksi', 'piket', 'riwayat'] as const).includes(
        next as 'rooms',
      )
        ? (next as 'rooms' | 'penempatan' | 'inspeksi' | 'piket' | 'riwayat')
        : 'rooms'
      setDormView({ tab: value })
    },
    [setDormView],
  )
  // Setter dibungkus useCallback: identitasnya dipakai sebagai dependensi
  // `filterChips` (useMemo), jadi kalau dibuat ulang tiap render, daftar chip
  // dihitung ulang tanpa alasan dan eslint menandai dependensi yang hilang.
  const setGender = useCallback(
    (next: DormGender | undefined) => setDormView({ gender: next ?? '' }),
    [setDormView],
  )
  const setStatus = useCallback(
    (next: DormStatus | undefined) => setDormView({ status: next ?? '' }),
    [setDormView],
  )
  const setMusyrifId = useCallback(
    (next: string | undefined) => setDormView({ musyrif: next ?? '' }),
    [setDormView],
  )
  const setShowPenuhOnly = useCallback(
    (next: boolean) => setDormView({ penuh: next }),
    [setDormView],
  )
  const setShowTersediaOnly = useCallback(
    (next: boolean) => setDormView({ tersedia: next }),
    [setDormView],
  )
  const [view, setView] = useState<ViewMode>(loadView)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Dorm | null>(null)
  const [drawerDorm, setDrawerDorm] = useState<Dorm | null>(null)
  const [assignState, setAssignState] = useState<AssignState | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [distributeOpen, setDistributeOpen] = useState(false)
  const [textPlaceOpen, setTextPlaceOpen] = useState(false)
  /** null = tertutup; array id kamar yang dicetak (1 kamar dari drawer / semua dari header) */
  const [rosterDormIds, setRosterDormIds] = useState<string[] | null>(null)
  const searchRef = useRef<InputRef>(null)

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_KEY, view)
    } catch {
      /* private mode — abaikan */
    }
  }, [view])

  const dormsQuery = useDorms()
  const occupancyQuery = useDormOccupancy()
  const musyrifQuery = useMusyrifBrief()
  const leadersQuery = useDormLeaders()

  const createMutation = useCreateDorm()
  const updateMutation = useUpdateDorm()
  const deleteMutation = useDeleteDorm()
  const assignMutation = useAssignStudents()
  const setRolesMutation = useSetDormRoles()

  const occupancyMap = useMemo(
    () => new Map((occupancyQuery.data ?? []).map((o) => [o.dorm_id, o.occupied])),
    [occupancyQuery.data],
  )

  // Pengurus kamar per kamar: ketua & mudabbir bisa lebih dari satu orang.
  const leadersMap = useMemo(() => {
    const map = new Map<string, { ketua: string[]; mudabbir: string[] }>()
    for (const row of leadersQuery.data ?? []) {
      const entry = map.get(row.dorm_id) ?? { ketua: [], mudabbir: [] }
      if (row.dorm_role === 'ketua') entry.ketua.push(row.name)
      else entry.mudabbir.push(row.name)
      map.set(row.dorm_id, entry)
    }
    return map
  }, [leadersQuery.data])

  const leadersLabel = useCallback(
    (dormId: string) => {
      const entry = leadersMap.get(dormId)
      if (!entry) return ''
      const parts: string[] = []
      if (entry.ketua.length > 0) parts.push(`Ketua: ${entry.ketua.join(', ')}`)
      if (entry.mudabbir.length > 0) parts.push(`Mudabbir: ${entry.mudabbir.join(', ')}`)
      return parts.join(' · ')
    },
    [leadersMap],
  )

  const allDorms = useMemo(() => dormsQuery.data ?? [], [dormsQuery.data])

  // Deep link dari kartu QR kamar: /dorms?room=<id> membuka drawer detail.
  const location = useLocation()
  const roomParam = new URLSearchParams(location.search).get('room')
  const [handledRoom, setHandledRoom] = useState<string | null>(null)
  if (roomParam && roomParam !== handledRoom && allDorms.length > 0) {
    const found = allDorms.find((d) => d.id === roomParam)
    if (found) {
      setHandledRoom(roomParam)
      setDrawerDorm(found)
    }
  }

  const isFull = (d: Dorm) => d.capacity > 0 && (occupancyMap.get(d.id) ?? 0) >= d.capacity

  const stats = useMemo(() => {
    const capacity = allDorms.reduce((sum, d) => sum + d.capacity, 0)
    const occupied = (occupancyQuery.data ?? []).reduce((sum, o) => sum + o.occupied, 0)
    return {
      total: allDorms.length,
      capacity,
      occupied,
      occupancyPct: capacity > 0 ? Math.round((occupied / capacity) * 100) : 0,
      full: allDorms.filter(isFull).length,
      available: allDorms.filter((d) => d.status !== 'inactive' && d.capacity - (occupancyMap.get(d.id) ?? 0) > 0)
        .length,
      emptyBeds: allDorms.reduce((sum, d) => sum + Math.max(0, d.capacity - (occupancyMap.get(d.id) ?? 0)), 0),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allDorms, occupancyQuery.data, occupancyMap])

  // Filter klien — instan, tanpa refetch server
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allDorms.filter((d) => {
      if (
        q &&
        !d.name.toLowerCase().includes(q) &&
        !d.musyrif?.name?.toLowerCase().includes(q) &&
        !(d.building ?? '').toLowerCase().includes(q) &&
        !(d.floor ?? '').toLowerCase().includes(q) &&
        !leadersLabel(d.id).toLowerCase().includes(q)
      )
        return false
      if (gender && d.gender !== gender) return false
      if (status && d.status !== status) return false
      if (musyrifId && d.musyrif_id !== musyrifId) return false
      if (showPenuhOnly && !isFull(d)) return false
      if (
        showTersediaOnly &&
        (d.status === 'inactive' || d.capacity - (occupancyMap.get(d.id) ?? 0) <= 0)
      )
        return false
      return true
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allDorms, search, gender, status, musyrifId, showPenuhOnly, showTersediaOnly, occupancyMap, leadersLabel])

  const pg = useTablePagination(rows.length, { label: 'kamar' })

  const resetFilters = () => {
    // Satu tulisan, bukan enam setter: semuanya pindah ke URL dan
    // setSearchParams menangkap nilai dari render saat handler dibuat, jadi
    // enam panggilan berturut-turut saling menimpa (lihat catatan di useUrlView).
    clearDormView()
    pg.setPage(1)
  }

  const filterChips = useMemo<FilterChip[]>(() => {
    const chips: FilterChip[] = []
    if (search)
      chips.push({ key: 'search', label: `Cari: "${search}"`, onClear: () => setSearch('') })
    if (gender)
      chips.push({
        key: 'gender',
        label: `Gender: ${GENDER_LABEL[gender]}`,
        onClear: () => setGender(undefined),
      })
    if (status)
      chips.push({
        key: 'status',
        label: `Status: ${STATUS_META[status].label}`,
        onClear: () => setStatus(undefined),
      })
    if (musyrifId) {
      const name = (musyrifQuery.data ?? []).find((t) => t.id === musyrifId)?.name
      chips.push({
        key: 'musyrif',
        label: `Musyrif: ${name ? formatDisplayName(name) : ''}`,
        onClear: () => setMusyrifId(undefined),
      })
    }
    if (showPenuhOnly)
      chips.push({ key: 'penuh', label: 'Hanya penuh', onClear: () => setShowPenuhOnly(false) })
    if (showTersediaOnly)
      chips.push({ key: 'tersedia', label: 'Hanya bersisa slot', onClear: () => setShowTersediaOnly(false) })
    return chips
  }, [
    search,
    gender,
    status,
    musyrifId,
    showPenuhOnly,
    showTersediaOnly,
    musyrifQuery.data,
    // Setter ikut didaftarkan: chip menyimpan callback-nya, jadi kalau
    // identitasnya berubah, chip lama akan memegang setter usang.
    setSearch,
    setGender,
    setStatus,
    setMusyrifId,
    setShowPenuhOnly,
    setShowTersediaOnly,
  ])

  // ------------------------------------------------------------
  // CRUD kamar
  // ------------------------------------------------------------
  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = useCallback((dorm: Dorm) => {
    setEditing(dorm)
    setFormOpen(true)
  }, [])

  const handleSubmit = (
    values: DormFormValues,
    leaderChanges?: { id: string; role: DormRole | null }[],
  ) => {
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan kamar')
    if (editing) {
      const dormId = editing.id
      updateMutation.mutate(
        { id: dormId, values },
        {
          onSuccess: async () => {
            if (leaderChanges && leaderChanges.length > 0) {
              try {
                await setRolesMutation.mutateAsync({ dormId, changes: leaderChanges })
              } catch (err) {
                message.error(err instanceof Error ? err.message : 'Gagal menyimpan pengurus kamar')
                return
              }
            }
            message.success('Kamar diperbarui')
            setFormOpen(false)
          },
          onError,
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          message.success('Kamar ditambahkan')
          setFormOpen(false)
        },
        onError,
      })
    }
  }

  const deleteDorm = deleteMutation.mutate
  const handleDelete = useCallback(
    (dorm: Dorm) => {
      deleteDorm(dorm.id, {
        onSuccess: () => {
          message.success('Kamar dihapus — penghuni dikosongkan')
          if (drawerDorm?.id === dorm.id) setDrawerDorm(null)
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menghapus kamar'),
      })
    },
    [deleteDorm, drawerDorm?.id, message],
  )

  // ------------------------------------------------------------
  // Penempatan santri
  // ------------------------------------------------------------
  const openAssign = (studentIds: string[], fixedDormId?: string) =>
    setAssignState({ studentIds, fixedDormId })

  const handleAssignSubmit = (studentIds: string[], dormId: string | null) => {
    assignMutation.mutate(
      { ids: studentIds, dormId },
      {
        onSuccess: () => {
          message.success(
            dormId
              ? `${studentIds.length} santri ditempatkan ke kamar`
              : `${studentIds.length} santri dikosongkan dari asrama`,
          )
          setAssignState(null)
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menyimpan penempatan'),
      },
    )
  }

  const handleEvict = (studentIds: string[]) => {
    assignMutation.mutate(
      { ids: studentIds, dormId: null },
      {
        onSuccess: () => message.success(`${studentIds.length} santri dikosongkan dari asrama`),
        onError: (err: Error) => message.error(err.message || 'Gagal mengosongkan penempatan'),
      },
    )
  }

  // ------------------------------------------------------------
  // Export CSV/Excel kamar (mengikuti filter aktif) & penempatan
  // ------------------------------------------------------------
  const buildDormExportRows = (): DormExportRow[] =>
    rows.map((d) => {
      const occupied = occupancyMap.get(d.id) ?? 0
      return {
        name: d.name,
        gender: d.gender ? (GENDER_LABEL[d.gender] ?? null) : null,
        capacity: d.capacity,
        occupied,
        musyrifName: d.musyrif?.name ?? null,
        leaders: leadersLabel(d.id),
        building: d.building ?? '',
        floor: d.floor ?? '',
        status: STATUS_META[d.status]?.label ?? d.status,
      }
    })

  const [exporting, setExporting] = useState(false)
  const handleExport = async () => {
    setExporting(true)
    try {
      const exportRows = buildDormExportRows()
      if (exportRows.length === 0) {
        message.warning('Tidak ada kamar untuk diekspor')
        return
      }
      const csv = Papa.unparse({
        fields: ['Kamar', 'Gedung', 'Lantai', 'Gender', 'Kapasitas', 'Terisi', 'Okupansi %', 'Musyrif', 'Pengurus', 'Status'],
        data: exportRows.map((d) => [
          d.name,
          d.building,
          d.floor,
          d.gender ?? '',
          d.capacity,
          d.occupied,
          d.capacity > 0 ? Math.round((d.occupied / d.capacity) * 100) : 0,
          d.musyrifName ?? '',
          d.leaders,
          d.status,
        ]),
      })
      // BOM agar UTF-8 terbaca benar saat dibuka di Excel
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `asrama-${dayjs().format('YYYY-MM-DD')}.csv`
      link.click()
      URL.revokeObjectURL(url)
      message.success(`${exportRows.length} kamar diekspor`)
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal mengekspor CSV')
    } finally {
      setExporting(false)
    }
  }

  const handleExportXlsx = async () => {
    setExporting(true)
    try {
      const exportRows = buildDormExportRows()
      if (exportRows.length === 0) {
        message.warning('Tidak ada kamar untuk diekspor')
        return
      }
      await downloadDormsXlsx(exportRows)
      message.success(`${exportRows.length} kamar diekspor (Excel)`)
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal mengekspor Excel')
    } finally {
      setExporting(false)
    }
  }

  const placementsExportMutation = usePlacementsExport()
  const handleExportPlacementsXlsx = () => {
    placementsExportMutation.mutate({ placement: 'all' }, {
      onSuccess: (data) => {
        if (data.length === 0) {
          message.warning('Tidak ada data penempatan untuk diekspor')
          return
        }
        void downloadPlacementsXlsx(data)
        message.success(`${data.length} baris penempatan diekspor (Excel)`)
      },
      onError: (err: Error) => message.error(err.message || 'Gagal mengekspor penempatan'),
    })
  }

  /** Kosongkan seluruh penghuni satu kamar — id diambil saat tombol ditekan */
  const handleEvictDorm = (dorm: Dorm) => {
    void fetchDormResidentIds(dorm.id)
      .then((ids) => {
        if (ids.length > 0) handleEvict(ids)
      })
      .catch((err: Error) => message.error(err.message || 'Gagal mengambil penghuni kamar'))
  }

  const handlePrintAllRosters = () => {
    if (allDorms.length === 0) {
      message.warning('Belum ada kamar untuk dicetak')
      return
    }
    setRosterDormIds(allDorms.map((d) => d.id))
  }

  // ------------------------------------------------------------
  // Shortcut keyboard (palet via tombol ? atau ikon di header)
  // ------------------------------------------------------------
  const anyOverlayOpen =
    formOpen ||
    !!drawerDorm ||
    !!assignState ||
    importOpen ||
    distributeOpen ||
    textPlaceOpen ||
    rosterDormIds !== null
  const shortcutItems = useMemo<ShortcutItem[]>(
    () => [
      {
        keys: ['N'],
        label: 'Tambah Kamar',
        description: 'Buka form kamar baru',
        group: 'Aksi',
        icon: <PlusOutlined />,
        run: openCreate,
        when: canWrite,
      },
      {
        keys: ['D'],
        label: 'Distribusi Otomatis',
        description: 'Bagi santri belum ditempatkan ke kamar bersisa',
        group: 'Aksi',
        icon: <DeploymentUnitOutlined />,
        run: () => setDistributeOpen(true),
        when: canWrite,
      },
      {
        keys: ['I'],
        label: 'Import Kamar',
        description: 'Impor kamar dari CSV',
        group: 'Aksi',
        icon: <ImportOutlined />,
        run: () => setImportOpen(true),
        when: canWrite,
      },
      {
        keys: ['T'],
        label: 'Penempatan via Teks',
        description: 'Tempel daftar kamar & santri, dicocokkan otomatis',
        group: 'Aksi',
        icon: <FileTextOutlined />,
        run: () => setTextPlaceOpen(true),
        when: canWrite,
      },
      {
        keys: ['E'],
        label: 'Export CSV',
        description: 'Unduh kamar sesuai filter aktif',
        group: 'Aksi',
        icon: <DownloadOutlined />,
        run: () => void handleExport(),
      },
      {
        keys: ['Ctrl', 'K'],
        label: 'Fokus pencarian',
        group: 'Aksi',
        icon: <SearchOutlined />,
        run: () => searchRef.current?.focus(),
      },
      {
        keys: ['B'],
        label: 'Ganti Tampilan',
        description: 'Tabel ↔ Papan kamar',
        group: 'Tampilan',
        icon: <AppstoreOutlined />,
        run: () => setView((v) => (v === 'tabel' ? 'papan' : 'tabel')),
      },
      {
        keys: ['?'],
        label: 'Palet shortcut',
        group: 'Bantuan',
        icon: <QuestionCircleOutlined />,
        run: () => toggle(),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canWrite, rows],
  )

  const { isOpen, close, toggle, sections } = useShortcuts({
    items: shortcutItems,
    isBlocked: anyOverlayOpen,
  })

  // ------------------------------------------------------------
  // Tabel kamar
  // ------------------------------------------------------------
  const columns: TableColumnsType<Dorm> = useMemo(() => [
    {
      title: 'Kamar',
      dataIndex: 'name',
      key: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (_, row) => (
        <div>
          <Button type="link" style={{ padding: 0, height: 'auto', fontWeight: 600 }} onClick={() => setDrawerDorm(row)}>
            {formatDisplayName(row.name)}
          </Button>
          {(row.building || row.floor) && (
            <div style={{ fontSize: 12, color: token.colorTextTertiary }}>
              {[row.building, row.floor ? `Lantai ${row.floor}` : null].filter(Boolean).join(' · ')}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Gender',
      dataIndex: 'gender',
      key: 'gender',
      width: 110,
      render: (v: DormGender | null) =>
        v ? <StatusTag color={GENDER_COLOR[v]}>{GENDER_LABEL[v] ?? v}</StatusTag> : '-',
    },
    {
      title: 'Okupansi',
      key: 'occupancy',
      width: 180,
      responsive: ['md'],
      sorter: (a, b) => {
        const pa = a.capacity > 0 ? (occupancyMap.get(a.id) ?? 0) / a.capacity : 0
        const pb = b.capacity > 0 ? (occupancyMap.get(b.id) ?? 0) / b.capacity : 0
        return pa - pb
      },
      render: (_, row) => {
        const occupied = occupancyMap.get(row.id) ?? 0
        const pct = row.capacity > 0 ? Math.min(100, Math.round((occupied / row.capacity) * 100)) : 0
        return (
          <Space size={10}>
            <Progress
              percent={pct}
              showInfo={false}
              size="small"
              style={{ width: 72, marginBottom: 0 }}
              strokeColor={occupancyStroke(pct)}
            />
            <Typography.Text style={{ fontSize: 12.5 }}>
              {occupied}/{row.capacity}
            </Typography.Text>
            {occupied > row.capacity && (
              <Tag color="red" style={{ marginInlineEnd: 0 }}>
                +{occupied - row.capacity}
              </Tag>
            )}
          </Space>
        )
      },
    },
    {
      title: 'Musyrif',
      key: 'musyrif',
      sorter: (a, b) => (a.musyrif?.name ?? '').localeCompare(b.musyrif?.name ?? ''),
      render: (_, row) => (row.musyrif?.name ? formatDisplayName(row.musyrif.name) : '-'),
      responsive: ['lg'],
    },
    {
      title: 'Pengurus',
      key: 'leaders',
      responsive: ['lg'],
      render: (_, row) => {
        const label = leadersLabel(row.id)
        return label ? (
          <Typography.Text style={{ fontSize: 12.5 }}>{formatDisplayName(label)}</Typography.Text>
        ) : (
          <Typography.Text type="secondary">-</Typography.Text>
        )
      },
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 160,
      render: (v: DormStatus | null, row) => {
        const occupied = occupancyMap.get(row.id) ?? 0
        const autoFull = v === 'active' && row.capacity > 0 && occupied >= row.capacity
        return (
          <Space size={4} wrap>
            {v && <StatusTag color={STATUS_META[v].color} icon={STATUS_META[v].icon}>{STATUS_META[v].label}</StatusTag>}
            {autoFull && <Tag color="orange">penuh (otomatis)</Tag>}
            {occupied > row.capacity && <Tag color="red">lebih {occupied - row.capacity}</Tag>}
          </Space>
        )
      },
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 120,
      render: (_, row) => (
        <Space size="small">
          <Tooltip title="Lihat detail">
            <Button
              type="text"
              icon={<EyeOutlined />}
              aria-label={`Lihat detail kamar ${formatDisplayName(row.name)}`}
              onClick={() => setDrawerDorm(row)}
            />
          </Tooltip>
          {canWrite && (
            <Tooltip title="Edit kamar">
              <Button
                type="text"
                icon={<EditOutlined />}
                aria-label={`Edit kamar ${formatDisplayName(row.name)}`}
                onClick={() => openEdit(row)}
              />
            </Tooltip>
          )}
          {canDelete && (
            <Popconfirm
              title="Hapus kamar ini?"
              description={
                (occupancyMap.get(row.id) ?? 0) > 0
                  ? `${occupancyMap.get(row.id)} penghuni akan dikosongkan dari kamar ini.`
                  : 'Data akan ditandai terhapus (soft delete).'
              }
              onConfirm={() => handleDelete(row)}
              okText="Hapus"
              cancelText="Batal"
            >
              <Tooltip title="Hapus kamar">
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label={`Hapus kamar ${formatDisplayName(row.name)}`}
                />
              </Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ], [canDelete, canWrite, handleDelete, leadersLabel, occupancyMap, openEdit, setDrawerDorm, token])

  const roomTab = (
    <div>
      <Space wrap style={{ marginBottom: 16 }}>
        <StatChip
          icon={<ApartmentOutlined />}
          label="Total Kamar"
          value={stats.total}
          color="indigo"
          loading={dormsQuery.isLoading}
          onClick={resetFilters}
        />
        <StatChip
          icon={<CheckCircleOutlined />}
          label="Santri Tertempatkan"
          value={`${stats.occupied} · ${stats.occupancyPct}%`}
          color="emerald"
          loading={occupancyQuery.isLoading}
        />
        <StatChip
          icon={<TeamOutlined />}
          label="Kamar Penuh"
          value={stats.full}
          color="rose"
          loading={dormsQuery.isLoading}
          active={showPenuhOnly}
          onClick={() => {
            // Dua filter saling eksklusif, jadi satu tulisan gabungan: dua
            // panggilan setDormView berturut-turut akan saling menimpa.
            setDormView({ penuh: !showPenuhOnly, tersedia: false })
            pg.setPage(1)
          }}
        />
        <StatChip
          icon={<PlusOutlined />}
          label="Bersisa Slot"
          value={stats.available}
          color="amber"
          loading={dormsQuery.isLoading}
          active={showTersediaOnly}
          onClick={() => {
            setDormView({ tersedia: !showTersediaOnly, penuh: false })
            pg.setPage(1)
          }}
        />
        <StatChip
          icon={<RestOutlined />}
          label="Tempat Tidur Kosong"
          value={stats.emptyBeds}
          color="purple"
          loading={dormsQuery.isLoading}
        />
      </Space>

      <Card>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
            paddingBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Input
            ref={searchRef}
            placeholder="Cari kamar / musyrif / pengurus…"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              pg.setPage(1)
            }}
            style={{ flex: '1 1 160px', minWidth: 150 }}
          />
          <Select
            placeholder="Gender"
            allowClear
            style={{ flex: '1 1 0', minWidth: 110 }}
            value={gender}
            onChange={(v) => {
              setGender(v)
              pg.setPage(1)
            }}
            options={GENDER_OPTIONS}
          />
          <Select
            placeholder="Status"
            allowClear
            style={{ flex: '1 1 0', minWidth: 110 }}
            value={status}
            onChange={(v) => {
              setStatus(v)
              pg.setPage(1)
            }}
            options={STATUS_OPTIONS}
          />
          <Select
            placeholder="Musyrif"
            allowClear
            showSearch
            optionFilterProp="label"
            style={{ flex: '1 1 0', minWidth: 110 }}
            value={musyrifId}
            onChange={(v) => {
              setMusyrifId(v)
              pg.setPage(1)
            }}
            loading={musyrifQuery.isLoading}
            options={(musyrifQuery.data ?? []).map((t) => ({ value: t.id, label: formatDisplayName(t.name) }))}
          />
          <Segmented
            style={{ marginInlineStart: 'auto' }}
            value={view}
            onChange={(v) => setView(v as ViewMode)}
            options={[
              { value: 'tabel', label: 'Tabel', icon: <TableOutlined /> },
              { value: 'papan', label: 'Papan', icon: <AppstoreOutlined /> },
            ]}
          />
        </div>
        <FilterChips chips={filterChips} marginTop={0} />

        {view === 'papan' ? (
          <BoardView
            dorms={rows}
            occupancyMap={occupancyMap}
            canWrite={canWrite}
            canDelete={canDelete}
            loading={dormsQuery.isPending}
            onOpen={(dorm) => setDrawerDorm(dorm)}
            onFill={(dorm) => openAssign([], dorm.id)}
            onEdit={openEdit}
            onDelete={handleDelete}
            onEvictAll={handleEvictDorm}
          />
        ) : isMobile ? (
          <>
            <DormListMobile
              rows={rows}
              loading={dormsQuery.isPending}
              occupancyMap={occupancyMap}
              leadersMap={leadersMap}
              canWrite={canWrite}
              canDelete={canDelete}
              hasFilters={rows.length !== allDorms.length}
              onDetail={(dorm) => setDrawerDorm(dorm)}
              onEdit={openEdit}
              onDelete={handleDelete}
            />
            {/* Kartu tidak membawa paginasi sendiri. */}
            {rows.length > pg.pageSize && (
              <Pagination
                simple
                current={pg.page}
                pageSize={pg.pageSize}
                total={rows.length}
                onChange={pg.setPage}
                style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}
              />
            )}
          </>
        ) : (
          <Table<Dorm>
            rowKey="id"
            columns={columns}
            dataSource={rows}
            loading={dormsQuery.isPending}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    allDorms.length === 0
                      ? 'Belum ada kamar'
                      : 'Tidak ada kamar yang cocok dengan filter'
                  }
                />
              ),
            }}
            pagination={pg.pagination}
            scroll={{ x: true }}
          />
        )}
      </Card>
    </div>
  )

  return (
    <div>
      <PageHeader
        title="Asrama"
        subtitle="Kamar, keterisian, dan penempatan santri"
        extra={
          dormTab === 'rooms' ? (
          <>
            <Dropdown
              trigger={['click']}
              placement="bottomRight"
              overlayStyle={{ minWidth: 280 }}
              menu={{
                items: [
                  {
                    key: 'kamar',
                    type: 'group' as const,
                    label: 'Kamar',
                    children: [
                      {
                        key: 'import',
                        icon: <ImportOutlined />,
                        disabled: !canWrite,
                        label: actionMenuLabel('Impor Kamar', 'Unggah daftar kamar dari CSV', ['I']),
                      },
                      {
                        key: 'export-csv',
                        icon: <FileTextOutlined />,
                        label: actionMenuLabel('Ekspor Kamar (CSV)', 'Sesuai filter aktif', ['E']),
                      },
                      {
                        key: 'export-xlsx',
                        icon: <FileExcelOutlined />,
                        label: actionMenuLabel('Ekspor Kamar (Excel)', 'Spreadsheet .xlsx'),
                      },
                    ],
                  },
                  {
                    key: 'penempatan',
                    type: 'group' as const,
                    label: 'Penempatan',
                    children: [
                      {
                        key: 'export-placements-xlsx',
                        icon: <FileExcelOutlined />,
                        label: actionMenuLabel('Ekspor Penempatan', 'Seluruh santri dan kamarnya (Excel)'),
                      },
                      {
                        key: 'text-place',
                        icon: <EditOutlined />,
                        disabled: !canWrite,
                        label: actionMenuLabel('Penempatan via Teks', 'Tempel daftar kamar dan santri', ['T']),
                      },
                      {
                        key: 'print',
                        icon: <PrinterOutlined />,
                        label: actionMenuLabel('Cetak Daftar Penghuni', 'Roster semua kamar'),
                      },
                    ],
                  },
                ],
                onClick: ({ key }) => {
                  if (key === 'import') setImportOpen(true)
                  if (key === 'export-csv') void handleExport()
                  if (key === 'export-xlsx') void handleExportXlsx()
                  if (key === 'export-placements-xlsx') handleExportPlacementsXlsx()
                  if (key === 'text-place') setTextPlaceOpen(true)
                  if (key === 'print') handlePrintAllRosters()
                },
              }}
            >
              <Tooltip title="Impor, ekspor & manajemen data asrama">
                <Button icon={<MoreOutlined />} loading={exporting} />
              </Tooltip>
            </Dropdown>
            {canWrite && (
              <>
                <Tooltip title="Bagi santri belum ditempatkan ke kamar bersisa">
                  <Button icon={<DeploymentUnitOutlined />} onClick={() => setDistributeOpen(true)} />
                </Tooltip>
                <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                  Tambah Kamar
                </Button>
              </>
            )}
          </>
          ) : undefined
        }
      />

      <TabBar
        variant="underline"
        idPrefix="dorms"
        label="Bagian asrama"
        items={[
          { key: 'rooms', label: 'Kamar' },
          { key: 'penempatan', label: 'Penempatan Santri' },
          { key: 'inspeksi', label: 'Inspeksi Kamar' },
          { key: 'piket', label: 'Piket' },
          { key: 'riwayat', label: 'Riwayat' },
        ]}
        value={dormTab}
        onChange={setDormTab}
      />
      <Suspense fallback={<LoadingBlock minHeight={260} />}>
      {dormTab === 'rooms' && roomTab}
      {dormTab === 'penempatan' && (
        <TabPlacements
          onAssign={(ids) => openAssign(ids)}
          onMoveOne={(id) => openAssign([id])}
          onEvict={handleEvict}
          onOpenTextPlace={() => setTextPlaceOpen(true)}
        />
      )}
      {dormTab === 'inspeksi' && <TabInspections />}
      {dormTab === 'piket' && <TabPiket />}
      {dormTab === 'riwayat' && <TabHistory />}
      </Suspense>

      <DormForm
        open={formOpen}
        dorm={editing}
        submitting={createMutation.isPending || updateMutation.isPending}
        onCancel={() => setFormOpen(false)}
        onSubmit={handleSubmit}
      />

      <DetailDrawer
        dorm={drawerDorm}
        occupied={drawerDorm ? (occupancyMap.get(drawerDorm.id) ?? 0) : 0}
        onClose={() => setDrawerDorm(null)}
        onFill={() => drawerDorm && openAssign([], drawerDorm.id)}
        onMove={(studentId) => openAssign([studentId])}
        onEvict={(studentId) => handleEvict([studentId])}
        onPrint={() => drawerDorm && setRosterDormIds([drawerDorm.id])}
        onEvictAll={() => drawerDorm && handleEvictDorm(drawerDorm)}
      />

      <AssignModal
        open={!!assignState}
        initialStudentIds={assignState?.studentIds}
        fixedDormId={assignState?.fixedDormId}
        submitting={assignMutation.isPending}
        onCancel={() => setAssignState(null)}
        onSubmit={handleAssignSubmit}
      />

      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} />

      <DistributeModal open={distributeOpen} onClose={() => setDistributeOpen(false)} />

      <PlaceModal open={textPlaceOpen} onClose={() => setTextPlaceOpen(false)} />

      <PrintModal
        open={rosterDormIds !== null}
        onClose={() => setRosterDormIds(null)}
        dorms={allDorms.filter((d) => rosterDormIds?.includes(d.id) ?? false)}
      />

      <ShortcutsModal open={isOpen} onClose={close} sections={sections} />
    </div>
  )
}
