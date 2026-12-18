import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  App,
  Avatar,
  Badge,
  Button,
  Card,
  Dropdown,
  Empty,
  Grid,
  Input,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Table,
  Tooltip,
  theme,
  type InputRef,
  type TableColumnsType,
  type TableProps,
} from 'antd'
import {
  CheckCircleOutlined,
  CheckSquareOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  ExportOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  FileExcelOutlined,
  HistoryOutlined,
  AuditOutlined,
  HeartOutlined,
  ManOutlined,
  MoreOutlined,
  PauseCircleOutlined,
  PlusOutlined,
  ReadOutlined,
  PushpinFilled,
  PushpinOutlined,
  SearchOutlined,
  SlidersOutlined,
  StopOutlined,
  SyncOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  WhatsAppOutlined,
  WomanOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons'
import { StatusTag } from '../../../shared/components/StatusTag'
import { StatChip } from '../../../shared/components/StatChip'
import { FilterChips, type FilterChip } from '../../../shared/components/FilterChips'
import { ActionBar } from '../../../shared/components/ActionBar'
import { SortIcon } from '../../../shared/components/SortIcon'
import { columnSortOrder, sortByFromTableChange } from '../../../shared/utils/tableSort'
import { ShortcutsModal } from '../../../shared/components/ShortcutsModal'
import { actionMenuLabel } from '../../../shared/components/ActionMenu'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { useShortcuts, type ShortcutItem } from '../../../shared/hooks/useShortcuts'
import { usePermissions, useProfile } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useUrlView, useSearchField } from '../../../shared/view/useUrlView'
import { useSavedViews } from '../../../shared/view/savedViews'
import { ViewActions } from '../../../shared/view/ViewActions'
import { SaveViewModal } from '../../../shared/view/SaveViewModal'
import {
  EMPLOYEE_CODEC,
  EMPLOYEE_VIEW_PARAMS,
  countEmployeeFilters,
  describeEmployeeView,
  parseEmployeeView,
  serializeEmployeeView,
} from '../employeeView'
import {
  useBulkDeleteEmployees,
  useBulkRestoreEmployees,
  useCreateEmployee,
  useDeleteEmployee,
  useEmployeeCategories,
  useSetEmployeePinned,
  useSetEmployeeStatusBulk,
  useEmployees,
  useUpdateEmployee,
} from '../hooks'
import { EmployeeForm } from './EmployeeForm'
import { EmployeeListMobile } from './EmployeeListMobile'
import { EmployeeDrawer } from './EmployeeDrawer'
import { ExportModal } from './ExportModal'
import { ImportModal } from './ImportModal'
import { WaModal } from './WaModal'
import { ColumnSettings, type ColumnVisibility } from './ColumnSettings'
import { waLink } from '../../students/wa'
import { supabase } from '../../../lib/supabase'
import { EMPLOYEE_STATUS_META, GENDER_LABEL } from '../status'
import type {
  Gender,
  Employee,
  EmployeeFormValues,
  EmployeeSort,
  EmployeeStatus,
  EmployeeType,
} from '../types'
import {
  EMPLOYEE_CATEGORY_FALLBACK,
  employeeCategoryLabel,
  EMPLOYEE_EMPLOYMENT_LABEL,
  EMPLOYEE_TYPE_LABEL,
} from '../types'

const MASK = '••••••'

const COLUMNS_STORAGE_KEY = 'teachers_columns'

// Default semua kolom opsional tampil — reset dari popover kolom juga pakai ini
const DEFAULT_COLUMNS: ColumnVisibility = {
  nbm: true,
  type: true,
  subject: true,
  employee_category: true,
  phone: true,
  status: true,
  join_date: true,
}

const STATUS_OPTIONS = [
  { label: 'Semua', value: '' },
  { label: 'Aktif', value: 'active' },
  { label: 'Nonaktif', value: 'inactive' },
  { label: 'Cuti', value: 'on_leave' },
]

const GENDER_TABS = [
  { label: 'Semua', value: '' },
  { label: 'Laki-laki', value: 'L', icon: <ManOutlined /> },
  { label: 'Perempuan', value: 'P', icon: <WomanOutlined /> },
]

const TYPE_OPTIONS = (Object.keys(EMPLOYEE_TYPE_LABEL) as EmployeeType[]).map((t) => ({
  value: t,
  label: EMPLOYEE_TYPE_LABEL[t],
}))

const SORT_OPTIONS: { value: EmployeeSort; label: string }[] = [
  { value: 'name_asc', label: 'Nama A–Z' },
  { value: 'name_desc', label: 'Nama Z–A' },
  { value: 'nbm_asc', label: 'NBM A–Z' },
  { value: 'nbm_desc', label: 'NBM Z–A' },
  { value: 'status_asc', label: 'Status A–Z' },
  { value: 'status_desc', label: 'Status Z–A' },
  { value: 'join_desc', label: 'Terbaru bergabung' },
  { value: 'join_asc', label: 'Terlama bergabung' },
]

// Pasangan [asc, desc] per kolom — dipakai header tabel, dropdown "Urutkan", dan onChange sorter
const SORT_PAIRS = {
  name: ['name_asc', 'name_desc'],
  nbm: ['nbm_asc', 'nbm_desc'],
  status: ['status_asc', 'status_desc'],
  join_date: ['join_asc', 'join_desc'],
} as const

interface DataTabProps {
  /** true saat tab ini aktif — wajib untuk gate portal aksi tab bar */
  active: boolean
  onNavigateTab: (tab: string) => void
}

/** Tab "Data Pegawai" — daftar pegawai lengkap: filter, pin, WA massal, status cepat */
export function DataTab({ active, onNavigateTab }: DataTabProps) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite, canDelete } = usePermissions()
  const { view, setView, applyQuery, clearView } = useUrlView(EMPLOYEE_CODEC, {
    persistKey: 'teachers_view',
    ownedParams: EMPLOYEE_VIEW_PARAMS,
  })
  const { search, setSearch } = useSearchField(view.search, (patch) => setView({ ...patch, page: 1 }))
  const { profile } = useProfile()
  const { views: savedViews, saveOpen: saveViewOpen, setSaveOpen: setSaveViewOpen, save: saveView, remove: removeView } =
    useSavedViews('employees', profile?.id)
  const debouncedSearch = search.trim()
  const status = view.status
  const gender = view.gender
  const subject = view.subject
  const type = view.type
  const employeeCategory = view.employeeCategory
  const missingWa = view.missingWa
  const sortBy = view.sortBy
  // Satu tulisan per event: setter selalu menyertakan reset halaman sekaligus.
  // Identitasnya distabilkan karena dipakai sebagai dependency useMemo chip.
  const setStatus = useCallback((v: EmployeeStatus | '') => setView({ status: v, page: 1 }), [setView])
  const setGender = useCallback((v: Gender | undefined) => setView({ gender: v, page: 1 }), [setView])
  const setSubject = useCallback((v: string | undefined) => setView({ subject: v, page: 1 }), [setView])
  const setType = useCallback((v: EmployeeType | undefined) => setView({ type: v, page: 1 }), [setView])
  const setEmployeeCategory = useCallback(
    (v: string | undefined) => setView({ employeeCategory: v, page: 1 }),
    [setView],
  )
  const setMissingWa = useCallback((v: boolean) => setView({ missingWa: v, page: 1 }), [setView])
  const setSortBy = useCallback((v: EmployeeSort | undefined) => setView({ sortBy: v, page: 1 }), [setView])
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [privacy, setPrivacy] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [waOpen, setWaOpen] = useState(false)
  const [exportScope, setExportScope] = useState<'filtered' | 'selected'>('filtered')
  const [editing, setEditing] = useState<Employee | null>(null)
  const [detail, setDetail] = useState<Employee | null>(null)
  const [columnVis, setColumnVis] = useState<ColumnVisibility>(() => {
    try {
      return { ...DEFAULT_COLUMNS, ...JSON.parse(localStorage.getItem(COLUMNS_STORAGE_KEY) ?? '{}') }
    } catch {
      return { ...DEFAULT_COLUMNS }
    }
  })

  const searchInputRef = useRef<InputRef>(null)

  const handleColumns = (next: ColumnVisibility) => {
    setColumnVis(next)
    try {
      localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(next))
    } catch {
      // penyimpanan penuh/tidak tersedia — pilihan tetap berlaku untuk sesi ini
    }
  }

  // Pola StudentsPage: fetch semua guru sekali (puluhan baris), filter+sort di memori
  const teachersQuery = useEmployees({ page: 1, pageSize: 1000 })
  const createMutation = useCreateEmployee()
  const updateMutation = useUpdateEmployee()
  const deleteMutation = useDeleteEmployee()
  const bulkDeleteMutation = useBulkDeleteEmployees()
  const bulkRestoreMutation = useBulkRestoreEmployees()
  const bulkStatusMutation = useSetEmployeeStatusBulk()
  const pinMutation = useSetEmployeePinned()
  const categoriesQuery = useEmployeeCategories()

  const allTeachers = useMemo(() => teachersQuery.data?.data ?? [], [teachersQuery.data])

  // Total dari server — untuk mendeteksi daftar terpotong batas 1000
  const totalActive = teachersQuery.data?.total ?? 0
  const isTruncated = totalActive > allTeachers.length

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const subjectOptions = useMemo(
    () =>
      [
        ...new Set(
          allTeachers.map((t) => t.subject).filter((s): s is string => !!s),
        ),
      ]
        .sort((a, b) => a.localeCompare(b, 'id'))
        .map((s) => ({ value: s, label: s })),
    [allTeachers],
  )

  const noWaCount = useMemo(
    () => allTeachers.filter((t) => !t.phone).length,
    [allTeachers],
  )

  const categoryList = categoriesQuery.data?.length ? categoriesQuery.data : EMPLOYEE_CATEGORY_FALLBACK
  const categoryOptions = useMemo(
    () =>
      categoryList
        .filter((c) => c.is_active)
        .map((c) => ({ value: c.key, label: c.label })),
    [categoryList],
  )
  const categoryLabel = useCallback(
    (key: string) => employeeCategoryLabel(categoryList, key),
    [categoryList],
  )

  const rows = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    const data = allTeachers.filter((t) => {
      if (
        q &&
        !`${t.name} ${t.nbm ?? ''} ${t.subject ?? ''} ${t.email ?? ''} ${t.phone ?? ''} ${t.nip ?? ''} ${t.nuptk ?? ''}`
          .toLowerCase()
          .includes(q)
      )
        return false
      if (status && t.status !== status) return false
      if (gender && t.gender !== gender) return false
      if (subject && t.subject !== subject) return false
      if (type && t.type !== type) return false
      if (employeeCategory && t.employee_category !== employeeCategory) return false
      if (missingWa && t.phone) return false
      return true
    })

    const cmpName = (a: Employee, b: Employee) => a.name.localeCompare(b.name, 'id')
    const cmpNbm = (a: Employee, b: Employee) =>
      (a.nbm ?? '').localeCompare(b.nbm ?? '', 'id', { numeric: true }) || cmpName(a, b)
    const cmpStatus = (a: Employee, b: Employee) =>
      EMPLOYEE_STATUS_META[a.status].label.localeCompare(
        EMPLOYEE_STATUS_META[b.status].label,
        'id',
      ) || cmpName(a, b)
    const cmpJoin = (a: Employee, b: Employee) =>
      (b.join_date ?? '').localeCompare(a.join_date ?? '') || cmpName(a, b)

    const comparators: Record<EmployeeSort, (a: Employee, b: Employee) => number> = {
      name_asc: cmpName,
      name_desc: (a, b) => cmpName(b, a),
      nbm_asc: cmpNbm,
      nbm_desc: (a, b) => cmpNbm(b, a),
      status_asc: cmpStatus,
      status_desc: (a, b) => cmpStatus(b, a),
      join_desc: cmpJoin,
      join_asc: (a, b) => cmpJoin(b, a),
    }
    // sort() modern stabil — sort kedua memindahkan pin ke atas tanpa merusak urutan
    const sorted = [...data].sort(comparators[sortBy ?? 'name_asc'])
    return sorted.sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned))
  }, [allTeachers, debouncedSearch, status, gender, subject, type, employeeCategory, missingWa, sortBy])

  // Pagination client-side — slice dari hasil filter+sort di memori
  const pg = useTablePagination(rows.length, {
    label: 'pegawai',
    storageKey: 'teachers_page_size',
    page: view.page,
    onPageChange: (page) => setView({ page }),
  })
  const paginatedRows = useMemo(
    () => rows.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [rows, pg.page, pg.pageSize],
  )

  const resetPage = pg.reset

  // Realtime: perubahan guru dari pengguna lain langsung menyegarkan daftar
  // & ringkasan (pewaris channel postgres_changes V1, kini via invalidateQueries)
  const queryClient = useQueryClient()
  useEffect(() => {
    // Satu event per baris datang beruntun saat impor/sinkron massal. Dulu
    // tiap event langsung meng-invalidate daftar pegawai + dashboard (10
    // query), jadi impor 500 pegawai = ratusan kali refetch. Kini digabung
    // satu invalidasi per jendela 500 ms.
    let timer: number | null = null
    const scheduleInvalidate = () => {
      if (timer !== null) return
      timer = window.setTimeout(() => {
        timer = null
        void queryClient.invalidateQueries({ queryKey: ['employees'] })
        void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      }, 500)
    }
    const channel = supabase
      .channel('teachers-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'employees' }, scheduleInvalidate)
      .subscribe()
    return () => {
      if (timer !== null) window.clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [queryClient])

  const clearAllFilters = () => {
    setSearch('')
    clearView()
    setSelectedIds([])
  }

  // Jumlah filter lanjutan aktif — badge di tombol "Lainnya"
  const advFilterCount = countEmployeeFilters(view)

  // Chip filter aktif — bisa dihapus satu per satu. Setter sudah mereset
  // halaman dalam satu tulisan, jadi chip tidak memanggil resetPage lagi.
  const filterChips = useMemo<FilterChip[]>(() => {
    const chips: FilterChip[] = []
    if (search.trim())
      chips.push({
        key: 'search',
        label: `Cari: "${search.trim()}"`,
        onClear: () => setSearch(''),
      })
    if (status)
      chips.push({
        key: 'status',
        label: `Status: ${EMPLOYEE_STATUS_META[status].label}`,
        onClear: () => setStatus(''),
      })
    if (gender)
      chips.push({
        key: 'gender',
        label: GENDER_LABEL[gender],
        onClear: () => setGender(undefined),
      })
    if (subject)
      chips.push({
        key: 'subject',
        label: `Mapel: ${subject}`,
        onClear: () => setSubject(undefined),
      })
    if (type)
      chips.push({
        key: 'type',
        label: `Jenis: ${EMPLOYEE_TYPE_LABEL[type]}`,
        onClear: () => setType(undefined),
      })
    if (employeeCategory)
      chips.push({
        key: 'employee-category',
        label: `Kategori: ${categoryLabel(employeeCategory)}`,
        onClear: () => setEmployeeCategory(undefined),
      })
    if (missingWa)
      chips.push({
        key: 'missing-wa',
        label: 'Tanpa WA',
        onClear: () => setMissingWa(false),
      })
    if (sortBy)
      chips.push({
        key: 'sort',
        label: `Urut: ${SORT_OPTIONS.find((o) => o.value === sortBy)?.label ?? sortBy}`,
        onClear: () => setSortBy(undefined),
      })
    return chips
  }, [search, status, gender, subject, type, employeeCategory, categoryLabel, missingWa, sortBy, setStatus, setGender, setSubject, setType, setEmployeeCategory, setMissingWa, setSortBy, setSearch])

  const toggleSelectAll = () => {
    // Memilih semua baris HASIL FILTER (lintas halaman) — bukan hanya halaman aktif
    const filteredIds = rows.map((r) => r.id)
    const allSelected = filteredIds.length > 0 && filteredIds.every((id) => selectedIdSet.has(id))
    setSelectedIds(
      allSelected
        ? selectedIds.filter((id) => !filteredIds.includes(id))
        : Array.from(new Set([...selectedIds, ...filteredIds])),
    )
  }

  const togglePrivacy = () => {
    const next = !privacy
    setPrivacy(next)
    message.info(
      next ? 'Mode privasi diaktifkan. Data sensitif disembunyikan.' : 'Mode privasi dinonaktifkan',
    )
  }

  const handleRefresh = () => {
    void teachersQuery.refetch()
  }

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (teacher: Employee) => {
    setEditing(teacher)
    setFormOpen(true)
  }

  const openExport = (scope: 'filtered' | 'selected') => {
    setExportScope(scope)
    setExportOpen(true)
  }

  const handleSubmit = (values: EmployeeFormValues) => {
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan pegawai')
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: (updated) => {
            message.success('Pegawai diperbarui')
            setFormOpen(false)
            // perbarui drawer bila sedang terbuka untuk guru yang sama
            setDetail((current) => (current?.id === updated.id ? updated : current))
          },
          onError,
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          message.success('Pegawai ditambahkan')
          setFormOpen(false)
        },
        onError,
      })
    }
  }

  /** Toast arsip dengan tombol Batalkan (pemulihan massal) */
  const showUndoToast = (ids: string[], count: number) => {
    const key = `undo-${Date.now()}`
    message.open({
      key,
      type: 'success',
      duration: 6,
      // AntD v6: message.open tidak lagi punya properti `btn` — tombol ikut di content
      content: (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span>{count === 1 ? '1 pegawai diarsipkan' : `${count} pegawai diarsipkan`}</span>
          <Button
            size="small"
            type="primary"
            onClick={() => {
              message.destroy(key)
              bulkRestoreMutation.mutate(ids, {
                onSuccess: () =>
                  message.success(count === 1 ? 'Pegawai dipulihkan' : `${count} pegawai dipulihkan`),
                onError: (err: Error) => message.error(err.message || 'Gagal memulihkan pegawai'),
              })
            }}
          >
            Batalkan
          </Button>
        </div>
      ),
    })
  }

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id, {
      onSuccess: () => {
        // bersihkan dari seleksi massal bila pegawai ini sedang dipilih
        setSelectedIds((prev) => prev.filter((sid) => sid !== id))
        setDetail((current) => (current?.id === id ? null : current))
        showUndoToast([id], 1)
      },
      onError: (err: Error) => message.error(err.message || 'Gagal mengarsipkan pegawai'),
    })
  }

  const bulkArchive = (ids: string[]) => {
    const count = ids.length
    bulkDeleteMutation
      .mutateAsync(ids)
      .then(() => {
        setSelectedIds([])
        showUndoToast(ids, count)
      })
      .catch((err: Error) => message.error(err.message || 'Gagal mengarsipkan pegawai'))
  }

  const bulkStatus = (next: EmployeeStatus) => {
    const label = EMPLOYEE_STATUS_META[next].label.toLowerCase()
    bulkStatusMutation
      .mutateAsync({ ids: selectedIds, status: next })
      .then(() => {
        setSelectedIds([])
        message.success(`Status ${selectedIds.length} pegawai diubah menjadi ${label}`)
      })
      .catch((err: Error) => message.error(err.message || 'Gagal mengubah status pegawai'))
  }

  /** Ganti status satu guru langsung dari sel Status di tabel */
  const quickStatus = (row: Employee, next: EmployeeStatus) => {
    bulkStatusMutation
      .mutateAsync({ ids: [row.id], status: next })
      .then(() => message.success(`Status ${row.name} → ${EMPLOYEE_STATUS_META[next].label}`))
      .catch((err: Error) => message.error(err.message || 'Gagal mengubah status pegawai'))
  }

  const togglePin = (row: Employee) => {
    pinMutation.mutate(
      { id: row.id, isPinned: !row.is_pinned },
      {
        onSuccess: () =>
          message.success(
            row.is_pinned ? `Sematkan "${row.name}" dilepas` : `"${row.name}" disematkan ke atas`,
          ),
        onError: (err: Error) => message.error(err.message || 'Gagal menyematkan pegawai'),
      },
    )
  }

  // -------------------------------------------------------------------------
  // Menu "Lainnya" di header
  // -------------------------------------------------------------------------

  const headerMenu = {
    items: [
      {
        key: 'data',
        type: 'group' as const,
        label: 'Data',
        children: [
          {
            key: 'import',
            icon: <FileExcelOutlined />,
            label: actionMenuLabel('Import Data', 'Unggah dari Excel atau Google Sheets', ['I']),
            disabled: !canWrite,
            onClick: () => setImportOpen(true),
          },
          {
            key: 'export',
            icon: <ExportOutlined />,
            label: actionMenuLabel('Export Data', 'Excel, PDF, atau CSV sesuai filter aktif', ['Ctrl', 'E']),
            onClick: () => openExport('filtered'),
          },
        ],
      },
    ],
  }

  // -------------------------------------------------------------------------
  // Shortcut keyboard (juga menjadi isi palet "?")
  // -------------------------------------------------------------------------

  const isBlocked = formOpen || importOpen || exportOpen || waOpen || detail !== null

  const shortcutItems: ShortcutItem[] = [
    {
      keys: ['Ctrl', 'K'],
      label: 'Fokus ke search',
      group: 'Navigasi',
      icon: <SearchOutlined />,
      run: () => searchInputRef.current?.focus(),
    },
    {
      keys: ['Ctrl', 'F'],
      label: 'Toggle filter lanjutan',
      group: 'Navigasi',
      icon: <SlidersOutlined />,
      run: () => setShowAdvanced((v) => !v),
    },
    {
      keys: ['Esc'],
      label: 'Tutup / clear / deselect',
      group: 'Navigasi',
      icon: <CloseOutlined />,
      // Bertahap: search, lalu seleksi, lalu filter — satu Esc tidak menghapus semuanya
      run: () => {
        if (search) {
          setSearch('')
          resetPage()
          return
        }
        if (selectedIds.length) {
          setSelectedIds([])
          return
        }
        if (status || gender || subject || type || missingWa || sortBy) clearAllFilters()
      },
    },
    {
      keys: ['N'],
      label: 'Tambah pegawai baru',
      group: 'Aksi',
      icon: <PlusOutlined />,
      when: canWrite,
      run: openCreate,
    },
    {
      keys: ['Ctrl', 'A'],
      label: 'Pilih semua / deselect',
      group: 'Aksi',
      icon: <CheckSquareOutlined />,
      run: toggleSelectAll,
    },
    {
      keys: ['Ctrl', 'E'],
      label: 'Buka export',
      group: 'Aksi',
      icon: <ExportOutlined />,
      run: () => openExport('filtered'),
    },
    {
      keys: ['I'],
      label: 'Import data',
      group: 'Aksi',
      icon: <FileExcelOutlined />,
      when: canWrite,
      run: () => setImportOpen(true),
    },
    {
      keys: ['A'],
      label: 'Buka arsip pegawai',
      group: 'Aksi',
      icon: <HistoryOutlined />,
      run: () => onNavigateTab('archive'),
    },
    {
      keys: ['P'],
      label: 'Mode privasi',
      group: 'Tampilan',
      icon: <EyeInvisibleOutlined />,
      run: togglePrivacy,
    },
    {
      keys: ['R'],
      label: 'Muat ulang data',
      group: 'Tampilan',
      icon: <SyncOutlined />,
      run: handleRefresh,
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

  const handleTableChange: TableProps<Employee>['onChange'] = (_pagination, _filters, sorter, extra) => {
    if (extra.action !== 'sort') return
    const s = Array.isArray(sorter) ? sorter[0] : sorter
    setSortBy(sortByFromTableChange(s, SORT_PAIRS))
    resetPage()
  }

  // Ikon sorter gaya Esceha.id — template di shared/components/SortIcon.
  // Dibungkus fungsi: antd memanggil sortIcon sebagai fungsi biasa, jadi komponen
  // harus dirender sebagai elemen agar hooks-nya legal.
  const sortIcon = ({ sortOrder }: { sortOrder?: 'ascend' | 'descend' | null }) => (
    <SortIcon sortOrder={sortOrder} />
  )

  // Urutan kolom sinkron dengan state sortBy (dipakai juga dropdown "Urutkan")
  const sortOrderOf = (key: keyof typeof SORT_PAIRS) =>
    columnSortOrder(sortBy, key, SORT_PAIRS)

  const statusCell = (row: Employee) => {
    const meta = EMPLOYEE_STATUS_META[row.status]
    const tag = (
      <StatusTag color={meta.color} icon={meta.icon}>
        {meta.label}
      </StatusTag>
    )
    if (!canWrite) return tag
    return (
      <Dropdown
        trigger={['click']}
        menu={{
          items: (['active', 'inactive', 'on_leave'] as EmployeeStatus[])
            .filter((s) => s !== row.status)
            .map((s) => ({ key: s, label: `Jadi ${EMPLOYEE_STATUS_META[s].label}` })),
          onClick: ({ key }) => quickStatus(row, key as EmployeeStatus),
        }}
      >
        <span style={{ cursor: 'pointer' }} title="Klik untuk ganti status">
          {tag}
        </span>
      </Dropdown>
    )
  }

  const columns: TableColumnsType<Employee> = [
    {
      title: 'Nama Pegawai',
      dataIndex: 'name',
      key: 'name',
      sorter: true,
      sortIcon,
      sortOrder: sortOrderOf('name'),
      render: (_, row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Avatar
            size={32}
            src={privacy ? undefined : row.photo_url || undefined}
            style={{ background: token.colorPrimaryBg, color: token.colorPrimaryTextActive, fontWeight: 700, flexShrink: 0 }}
          >
            {privacy ? '*' : row.name.charAt(0).toUpperCase()}
          </Avatar>
          <div style={{ minWidth: 0, flex: 1 }}>
            <Button
              type="link"
              title={row.name}
              style={{
                padding: 0,
                height: 'auto',
                fontWeight: 600,
                fontSize: 14,
                display: 'block',
                maxWidth: '100%',
              }}
              onClick={() => setDetail(row)}
            >
              <span
                style={{
                  display: 'block',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  textAlign: 'left',
                }}
              >
                {row.name}
              </span>
            </Button>
            {row.email && (
              <div
                style={{
                  fontSize: 12,
                  color: token.colorTextTertiary,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {privacy ? MASK : row.email}
              </div>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'NBM',
      dataIndex: 'nbm',
      key: 'nbm',
      width: 108,
      sorter: true,
      sortIcon,
      sortOrder: sortOrderOf('nbm'),
      responsive: ['md'],
      hidden: !(columnVis.nbm ?? true),
      render: (v: string | null) => {
        const text = privacy && v ? MASK : (v ?? '')
        return text ? (
          <span
            title={text}
            style={{
              display: 'block',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {text}
          </span>
        ) : (
          <span style={{ color: token.colorTextTertiary }}>-</span>
        )
      },
    },
    {
      title: 'Jenis Tugas',
      dataIndex: 'type',
      key: 'type',
      width: 116,
      responsive: ['xl'],
      hidden: !(columnVis.type ?? true),
      render: (_, row) => {
        const typeLabel = row.type ? EMPLOYEE_TYPE_LABEL[row.type] : ''
        const employment = row.employment_status
        if (!typeLabel && !employment) {
          return <span style={{ color: token.colorTextTertiary }}>-</span>
        }
        return (
          <div style={{ minWidth: 0 }}>
            {typeLabel && (
              <div
                title={typeLabel}
                style={{
                  fontSize: 13,
                  fontWeight: 500,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {typeLabel}
              </div>
            )}
            {employment && (
              <div
                title={EMPLOYEE_EMPLOYMENT_LABEL[employment]}
                style={{ fontSize: 11.5, color: token.colorTextTertiary, whiteSpace: 'nowrap' }}
              >
                {employment}
              </div>
            )}
          </div>
        )
      },
    },
    {
      title: 'Mapel',
      dataIndex: 'subject',
      key: 'subject',
      width: 136,
      responsive: ['xl'],
      hidden: !(columnVis.subject ?? true),
      render: (v: string | null) => (
        <span
          title={v ?? undefined}
          style={{
            display: 'block',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {v || '-'}
        </span>
      ),
    },
    {
      title: 'Kategori Pegawai',
      dataIndex: 'employee_category',
      key: 'employee_category',
      width: 168,
      responsive: ['xl'],
      hidden: !(columnVis.employee_category ?? true),
      render: (v: string | null) => {
        const label = v ? categoryLabel(v) : '-'
        return (
          <span
            title={label}
            style={{
              display: 'block',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {label}
          </span>
        )
      },
    },
    {
      title: 'No. HP',
      dataIndex: 'phone',
      key: 'phone',
      width: 144,
      responsive: ['xxl'],
      hidden: !(columnVis.phone ?? true),
      render: (v: string | null) => {
        const text = privacy && v ? MASK : (v ?? '')
        return text ? (
          <span
            title={text}
            style={{
              display: 'block',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {text}
          </span>
        ) : (
          <span style={{ color: token.colorTextTertiary }}>-</span>
        )
      },
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 112,
      sorter: true,
      sortIcon,
      sortOrder: sortOrderOf('status'),
      hidden: !(columnVis.status ?? true),
      render: (_: EmployeeStatus, row) => statusCell(row),
    },
    {
      title: 'Bergabung',
      dataIndex: 'join_date',
      key: 'join_date',
      width: 124,
      sorter: true,
      sortIcon,
      sortOrder: sortOrderOf('join_date'),
      responsive: ['xxl'],
      hidden: !(columnVis.join_date ?? true),
      render: (v: string | null) => (
        <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
          {v ? new Date(v).toLocaleDateString('id-ID') : '-'}
        </span>
      ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 200,
      render: (_, row) => (
        <Space size={0}>
          <Tooltip title={row.is_pinned ? 'Lepas sematan' : 'Sematkan ke atas'}>
            <Button
              type="text"
              aria-label={row.is_pinned ? `Lepas sematan ${row.name}` : `Sematkan ${row.name}`}
              icon={
                row.is_pinned ? (
                  <PushpinFilled style={{ color: token.colorWarning }} />
                ) : (
                  <PushpinOutlined />
                )
              }
              onClick={() => togglePin(row)}
            />
          </Tooltip>
          <Tooltip title={row.phone ? 'Chat WhatsApp' : 'Nomor HP belum tersedia'}>
            <span>
              <Button
                type="text"
                aria-label={`Chat WhatsApp ${row.name}`}
                disabled={!row.phone}
                icon={<WhatsAppOutlined style={{ color: row.phone ? token.colorSuccess : undefined }} />}
                onClick={() => row.phone && window.open(waLink(row.phone), '_blank', 'noopener')}
              />
            </span>
          </Tooltip>
          {canWrite && (
            <Tooltip title="Edit">
              <Button
                type="text"
                aria-label={`Edit ${row.name}`}
                icon={<EditOutlined />}
                onClick={() => openEdit(row)}
              />
            </Tooltip>
          )}
          {canDelete && (
            <Popconfirm
              title="Hapus pegawai ini?"
              description="Data akan ditandai terhapus (soft delete)."
              onConfirm={() => handleDelete(row.id)}
              okText="Ya, Hapus"
              cancelText="Batal"
            >
              <Tooltip title="Hapus">
                <Button
                  type="text"
                  danger
                  aria-label={`Hapus ${row.name}`}
                  icon={<DeleteOutlined />}
                />
              </Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ]

  const counts = useMemo(() => {
    const c = { total: allTeachers.length, active: 0, inactive: 0, on_leave: 0, guru: 0, karyawan: 0, pengabdian: 0 }
    for (const t of allTeachers) {
      c[t.status] += 1
      if (t.type) c[t.type] += 1
    }
    return c
  }, [allTeachers])

  // Sinkron dengan toggleSelectAll & dropdown pilihan tabel: semua baris hasil filter
  const allFilteredSelected = rows.length > 0 && rows.every((r) => selectedIdSet.has(r.id))

  const selectedTeachers = useMemo(
    () => allTeachers.filter((t) => selectedIdSet.has(t.id)),
    [allTeachers, selectedIdSet],
  )

  // Aksi halaman di ujung kanan tab bar (judul & subtitle ada di shell, di atas tab bar)
  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang (R)">
        <Button icon={<SyncOutlined spin={teachersQuery.isFetching} />} onClick={handleRefresh} />
      </Tooltip>
      <Dropdown menu={headerMenu} trigger={['click']} placement="bottomRight" overlayStyle={{ minWidth: 300 }}>
        <Tooltip title="Menu lainnya">
          <Button icon={<MoreOutlined />} />
        </Tooltip>
      </Dropdown>
      <Tooltip title="Shortcut keyboard (?)">
        <Button icon={<QuestionCircleOutlined />} onClick={shortcuts.open} />
      </Tooltip>
      <Tooltip title="Mode privasi (P)">
        <Button
          icon={privacy ? <EyeInvisibleOutlined /> : <EyeOutlined />}
          onClick={togglePrivacy}
          style={
            privacy
              ? {
                  background: token.colorWarningBg,
                  borderColor: token.colorWarningBorder,
                  color: token.colorWarningTextActive,
                }
              : undefined
          }
        />
      </Tooltip>
      {canWrite && (
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Tambah Pegawai
        </Button>
      )}
    </Space>,
  )

  return (
    <div>
      {/* Judul & subtitle dirender shell (di atas tab bar); aksi halaman di ujung kanan tab bar */}
      {tabActions}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <StatChip
          icon={<TeamOutlined />}
          label="Total Pegawai"
          value={counts.total}
          color="indigo"
          loading={teachersQuery.isPending}
          onClick={() => {
            setStatus('')
            resetPage()
          }}
        />
        <StatChip
          icon={<CheckCircleOutlined />}
          label="Aktif"
          value={counts.active}
          color="emerald"
          loading={teachersQuery.isPending}
          active={status === 'active'}
          onClick={() => {
            setStatus('active')
            resetPage()
          }}
        />
        <StatChip
          icon={<StopOutlined />}
          label="Nonaktif"
          value={counts.inactive}
          color="rose"
          loading={teachersQuery.isPending}
          active={status === 'inactive'}
          hideIfZero
          onClick={() => {
            setStatus('inactive')
            resetPage()
          }}
        />
        <StatChip
          icon={<PauseCircleOutlined />}
          label="Cuti"
          value={counts.on_leave}
          color="amber"
          loading={teachersQuery.isPending}
          active={status === 'on_leave'}
          hideIfZero
          onClick={() => {
            setStatus('on_leave')
            resetPage()
          }}
        />
        {/* Chip per tipe tugas — Guru, Karyawan, dan Pengabdian */}
        <StatChip
          icon={<ReadOutlined />}
          label="Guru"
          value={counts.guru}
          color="sky"
          loading={teachersQuery.isPending}
          active={type === 'guru'}
          onClick={() => {
            setType(type === 'guru' ? undefined : 'guru')
            resetPage()
          }}
        />
        <StatChip
          icon={<AuditOutlined />}
          label="Karyawan"
          value={counts.karyawan}
          color="purple"
          loading={teachersQuery.isPending}
          active={type === 'karyawan'}
          hideIfZero
          onClick={() => {
            setType(type === 'karyawan' ? undefined : 'karyawan')
            resetPage()
          }}
        />
        <StatChip
          icon={<HeartOutlined />}
          label="Pengabdian"
          value={counts.pengabdian}
          color="slate"
          loading={teachersQuery.isPending}
          active={type === 'pengabdian'}
          hideIfZero
          onClick={() => {
            setType(type === 'pengabdian' ? undefined : 'pengabdian')
            resetPage()
          }}
        />
        {/* Insight: guru tanpa WA. Dulu Ini `Button` AntD dengan latar kuning
            penuh, jadi bentuk, tinggi, dan radius-nya beda sendiri dari tujuh
            StatChip di sebelahnya. Sekarang chip yang sama; warna amber hanya
            menandai bahwa angkanya perlu ditindaklanjuti, dan kliknya
            menyaring. */}
        <StatChip
          icon={<WhatsAppOutlined />}
          label="Tanpa WA"
          value={noWaCount}
          color="amber"
          loading={teachersQuery.isPending}
          active={missingWa}
          hideIfZero
          onClick={() => {
            setMissingWa(!missingWa)
            resetPage()
          }}
        />
      </div>

      <Card>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 14,
            paddingBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Segmented
            options={STATUS_OPTIONS}
            value={status}
            onChange={(v) => setStatus(v as EmployeeStatus | '')}
          />
          <Segmented
            options={GENDER_TABS}
            value={gender ?? ''}
            onChange={(v) => setGender(v === '' ? undefined : (v as Gender))}
          />
          <Input
            ref={searchInputRef}
            placeholder="Cari nama / NBM / mapel / email…"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: '1 1 160px', minWidth: 150 }}
          />
          <Tooltip title="Pilih semua hasil filter / batal (Ctrl+A)">
            <Button
              icon={<CheckSquareOutlined />}
              type={allFilteredSelected ? 'primary' : 'default'}
              onClick={toggleSelectAll}
            >
              {selectedIds.length > 0 ? `${selectedIds.length} Terpilih` : 'Pilih'}
            </Button>
          </Tooltip>
          <Badge count={advFilterCount} size="small" offset={[-6, 6]}>
            <Button
              icon={<SlidersOutlined />}
              type={showAdvanced ? 'primary' : 'default'}
              onClick={() => setShowAdvanced((v) => !v)}
            >
              Lainnya
            </Button>
          </Badge>
          <ViewActions
            savedViews={savedViews}
            onOpenSave={() => setSaveViewOpen(true)}
            onApply={applyQuery}
            onRemove={removeView}
            canSave={rows.length > 0}
            describe={(query) => describeEmployeeView(parseEmployeeView(new URLSearchParams(query)), categoryLabel)}
          />
        </div>

        {showAdvanced && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 8,
              marginTop: 12,
              marginBottom: 12,
            }}
          >
            <Select
              placeholder="Jenis tugas"
              allowClear
              style={{ flex: '1 1 0', minWidth: 120 }}
              value={type}
              onChange={setType}
              options={TYPE_OPTIONS}
            />
            <Select
              placeholder="Mata pelajaran"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ flex: '1 1 0', minWidth: 140 }}
              value={subject}
              onChange={setSubject}
              options={subjectOptions}
            />
            <Select
              placeholder="Kategori pegawai"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ flex: '1 1 0', minWidth: 140 }}
              value={employeeCategory}
              onChange={setEmployeeCategory}
              options={categoryOptions}
            />
            <Select
              placeholder="Urutkan"
              allowClear
              style={{ flex: '1 1 0', minWidth: 120 }}
              value={sortBy}
              onChange={setSortBy}
              options={SORT_OPTIONS}
            />
            <ColumnSettings value={columnVis} onChange={handleColumns} />
            {/* Reset menempel di ujung baris yang sama, bukan terlempar ke baris baru */}
            <Button icon={<CloseOutlined />} onClick={clearAllFilters} style={{ marginLeft: 'auto' }}>
              Reset
            </Button>
          </div>
        )}

        <FilterChips chips={filterChips} marginTop={showAdvanced ? 0 : 12} />

        {isTruncated && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12, borderRadius: 10 }}
            message={`Menampilkan ${allTeachers.length.toLocaleString('id')} dari ${totalActive.toLocaleString('id')} pegawai`}
            description="Daftar dibatasi 1.000 pegawai. Gunakan filter atau pencarian untuk melihat pegawai lainnya. Ekspor tetap mencakup seluruh data yang cocok."
          />
        )}

        {isMobile ? (
          <EmployeeListMobile
            rows={paginatedRows}
            loading={teachersQuery.isPending}
            emptyText={
              allTeachers.length > 0
                ? 'Tidak ada pegawai yang cocok dengan filter'
                : 'Belum ada pegawai. Tambahkan data pegawai pertama.'
            }
            privacy={privacy}
            canWrite={canWrite}
            canDelete={canDelete}
            page={pg.page}
            pageSize={pg.pageSize}
            onPageChange={pg.setPage}
            onDetail={(row) => setDetail(row)}
            onEdit={openEdit}
            onTogglePin={togglePin}
            onDelete={handleDelete}
            onStatusChange={(row, status) => void quickStatus(row, status)}
            selectedIds={selectedIds}
            onToggleSelect={(id, checked) =>
              setSelectedIds((prev) => (checked ? [...prev, id] : prev.filter((sid) => sid !== id)))
            }
          />
        ) : (
        <Table<Employee>
          rowKey="id"
          columns={columns}
          dataSource={paginatedRows}
          loading={teachersQuery.isPending}
          onChange={handleTableChange}
          showSorterTooltip={false}
          onRow={(row) => ({
            style: row.is_pinned ? { background: token.colorWarningBg } : undefined,
          })}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  allTeachers.length > 0
                    ? 'Tidak ada pegawai yang cocok dengan filter'
                    : 'Belum ada pegawai — tambahkan data pegawai pertama'
                }
              />
            ),
          }}
          rowSelection={{
            selectedRowKeys: selectedIds,
            onChange: (keys) => setSelectedIds(keys as string[]),
            selections: [
              {
                key: 'all-filtered',
                text: `Pilih semua hasil filter (${rows.length} pegawai)`,
                onSelect: () => setSelectedIds(rows.map((r) => r.id)),
              },
              Table.SELECTION_INVERT,
              {
                key: 'none',
                text: 'Kosongkan pilihan',
                onSelect: () => setSelectedIds([]),
              },
            ],
          }}
          pagination={pg.pagination}
          tableLayout="fixed"
        />
        )}
      </Card>

      {/* Bar aksi massal — muncul saat ada pegawai yang dipilih */}
      <ActionBar
        count={selectedIds.length}
        onClear={() => setSelectedIds([])}
        actions={[
          { key: 'wa', label: 'WA Massal', icon: <WhatsAppOutlined />, onClick: () => setWaOpen(true) },
          { key: 'export', label: 'Ekspor', icon: <ExportOutlined />, onClick: () => openExport('selected') },
          {
            key: 'activate',
            label: 'Aktifkan',
            icon: <CheckCircleOutlined />,
            hidden: !canWrite,
            loading: bulkStatusMutation.isPending,
            confirm: { title: `Set ${selectedIds.length} pegawai menjadi "aktif"?`, okText: 'Ya, Terapkan' },
            onClick: () => bulkStatus('active'),
          },
          {
            key: 'deactivate',
            label: 'Nonaktifkan',
            icon: <StopOutlined />,
            hidden: !canWrite,
            loading: bulkStatusMutation.isPending,
            confirm: { title: `Set ${selectedIds.length} pegawai menjadi "nonaktif"?`, okText: 'Ya, Terapkan' },
            onClick: () => bulkStatus('inactive'),
          },
          {
            key: 'archive',
            label: 'Arsipkan',
            icon: <DeleteOutlined />,
            variant: 'danger',
            hidden: !canDelete,
            loading: bulkDeleteMutation.isPending,
            confirm: {
              title: `Arsipkan ${selectedIds.length} pegawai terpilih?`,
              description: 'Data akan ditandai terhapus (soft delete) dan bisa dipulihkan lewat tab Arsip.',
              okText: 'Ya, Arsipkan',
            },
            onClick: () => bulkArchive(selectedIds),
          },
        ]}
      />

      <EmployeeForm
        open={formOpen}
        teacher={editing}
        submitting={createMutation.isPending || updateMutation.isPending}
        onCancel={() => setFormOpen(false)}
        onSubmit={handleSubmit}
      />

      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} />

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        filters={{
          search: debouncedSearch || undefined,
          status: status || undefined,
          gender,
          subject,
          type,
          missingWa: missingWa || undefined,
          sortBy,
        }}
        selectedIds={selectedIds}
        defaultScope={exportScope}
        filteredCount={rows.length}
      />

      <WaModal
        open={waOpen}
        employees={selectedTeachers}
        onClose={() => setWaOpen(false)}
      />

      <EmployeeDrawer
        open={!!detail}
        teacher={detail}
        isPrivacyMode={privacy}
        onClose={() => setDetail(null)}
        onEdit={canWrite ? openEdit : undefined}
      />

      <SaveViewModal
        open={saveViewOpen}
        onClose={() => setSaveViewOpen(false)}
        summary={describeEmployeeView(view, categoryLabel)}
        savedViews={savedViews}
        onSave={(name) => saveView(name, serializeEmployeeView(view).toString())}
      />

      <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />
    </div>
  )
}
