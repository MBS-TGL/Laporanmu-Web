import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { FilterChip } from '../../../shared/components/FilterChips'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { matchesStudentList } from '../filterStudents'
import {
  countFilters,
  defaultView,
  parseListView,
  serializeListView,
  VIEW_PARAMS,
  type ListView,
} from '../listView'
import {
  deleteSavedView,
  loadSavedViews,
  saveSavedView,
} from '../savedViews'
import { useProfile } from '../../../shared/hooks/useProfile'
import {
  useClassesBrief,
  useStudentPhotos,
  useStudentStats,
  useStudents,
  useDormsBrief as useDorms,
} from '../hooks'
import { STUDENT_STATUS_META } from '../status'
import { SORT_OPTIONS, MISSING_OPTIONS, POINT_OPTIONS } from '../tabs/StudentOptions'
import { WAFA_OPTIONS } from '../types'
import type {
  Gender,
  MissingField,
  PointMode,
  SortOption,
  Student,
  StudentStatus,
  WafaMode,
} from '../types'

/** Filter terakhir daftar Santri, dipulihkan saat halaman dibuka tanpa query. */
const STUDENT_VIEW_STORAGE_KEY = 'students_view'

/** Fallback stabil saat data foto belum termuat (lihat `photos` di bawah). */
const EMPTY_PHOTOS: Record<string, string> = {}

/**
 * State, query, dan memo turunan tab Santri Aktif.
 * Handler UI & mutasi tetap di StudentsPage — hook ini hanya data + turunannya.
 *
 * Sumber kebenaran filter adalah query URL (`?q=&classId=&sort=&page=`), bukan
 * state lokal: refresh, bookmark, dan tautan yang dibagikan menghasilkan daftar
 * yang sama. Nilai yang tidak dikenal diabaikan oleh `parseListView`.
 */
export function useStudentPageState() {
  const [searchParams, setSearchParams] = useSearchParams()
  const view = useMemo(() => parseListView(searchParams), [searchParams])

  // Satu pintu tulis. Bentuk fungsi dipakai agar tulisan selalu dibangun dari
  // parameter TERBARU: dua tulisan dalam satu event (mis. "kelas terendah"
  // menyetel kelas + kelengkapan) bertumpuk, bukan saling menimpa.
  const persistView = useCallback((next: ListView) => {
    try {
      const canonical = serializeListView(next).toString()
      // Tampilan default = URL polos. Hapus entri, jangan simpan string kosong:
      // selama entri lama ada, pemulihan akan mengembalikannya setiap URL polos.
      if (canonical) localStorage.setItem(STUDENT_VIEW_STORAGE_KEY, canonical)
      else localStorage.removeItem(STUDENT_VIEW_STORAGE_KEY)
    } catch {
      // penyimpanan penuh/tidak tersedia: filter tetap berlaku untuk sesi ini
    }
  }, [])

  const setView = useCallback(
    (patch: Partial<ListView>) => {
      setSearchParams(
        (prev) => {
          const next = { ...parseListView(prev), ...patch }
          // Simpan bentuk kanonik tampilan BARU. Mengembalikan filter ke default
          // (mis. status kembali ke "Aktif") menghasilkan URL polos, sementara
          // effect simpan di bawah sengaja melewati URL polos. Tanpa tulisan di
          // sini, entri lama tertinggal dan dipulihkan lagi: pengguna tidak bisa
          // kembali ke tampilan awal.
          persistView(next)
          return serializeListView(next, prev)
        },
        { replace: true, preventScrollReset: true },
      )
    },
    [setSearchParams, persistView],
  )

  // Pulihkan filter terakhir HANYA saat URL polos: tautan yang membawa filter
  // selalu menang, jadi URL yang dibagikan tetap menghasilkan daftar yang sama.
  // URL "polos" = tanpa satu pun parameter milik daftar ini.
  useEffect(() => {
    if (VIEW_PARAMS.some((key) => searchParams.has(key))) return
    let raw: string | null
    try {
      raw = localStorage.getItem(STUDENT_VIEW_STORAGE_KEY)
    } catch {
      return
    }
    if (!raw) return
    const next = serializeListView(parseListView(new URLSearchParams(raw)), searchParams)
    if (next.toString() === searchParams.toString()) return
    setSearchParams(next, { replace: true, preventScrollReset: true })
  }, [searchParams, setSearchParams])

  // Simpan tampilan aktif supaya kunjungan berikutnya membuka filter yang sama.
  // Bentuk kanonik hasil serialize, bukan query mentah. Tampilan default
  // menghapus entri (lihat `persistView`), supaya URL polos tidak dipulihkan
  // balik ke filter lama.
  useEffect(() => {
    if (!VIEW_PARAMS.some((key) => searchParams.has(key))) return
    persistView(parseListView(searchParams))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  // Pencarian: input punya state sendiri, URL menyusul setelah jeda.
  // Kalau nilai input diambil langsung dari URL, setiap navigasi (async)
  // menimpa karakter yang baru diketik — terbukti dengan mengetik cepat:
  // "budi santoso" berubah balik jadi 1 karakter. Jadi input adalah sumber
  // kebenaran saat mengetik, dan URL hanya menyimpan hasil akhirnya.
  const [search, setSearch] = useState(view.search)
  const [syncedUrlSearch, setSyncedUrlSearch] = useState(view.search)
  // URL berubah dari luar (tombol kembali, tampilan tersimpan, chip) — adopsi.
  if (view.search !== syncedUrlSearch) {
    setSyncedUrlSearch(view.search)
    if (view.search !== search) setSearch(view.search)
  }
  useEffect(() => {
    if (search === view.search) return
    const timer = setTimeout(() => setView({ search, page: 1 }), 250)
    return () => clearTimeout(timer)
  }, [search, view.search, setView])
  const debouncedSearch = search.trim()

  // Setter lama dipertahankan sebagai pembungkus supaya ActiveTab tidak berubah bentuk.
  const setClassId = useCallback((v: string | undefined) => setView({ classId: v, page: 1 }), [setView])
  const setDormId = useCallback((v: string | undefined) => setView({ dormId: v, page: 1 }), [setView])
  const setTag = useCallback((v: string | undefined) => setView({ tag: v, page: 1 }), [setView])
  const setGender = useCallback((v: Gender | undefined) => setView({ gender: v, page: 1 }), [setView])
  const setStatus = useCallback((v: StudentStatus | '') => setView({ status: v || 'active', page: 1 }), [setView])
  const setSortBy = useCallback((v: SortOption | undefined) => setView({ sortBy: v, page: 1 }), [setView])
  const setMissing = useCallback((v: MissingField | undefined) => setView({ missing: v, page: 1 }), [setView])
  const setPointMode = useCallback((v: PointMode | undefined) => setView({ pointMode: v, page: 1 }), [setView])
  const setWafaMode = useCallback((v: WafaMode | undefined) => setView({ wafaMode: v, page: 1 }), [setView])

  // Dua filter sekaligus dalam SATU tulisan — dua panggilan setView berturut-turut
  // akan saling menimpa karena keduanya membaca parameter render yang sama.
  const setClassAndMissing = useCallback(
    (classId: string, missing: MissingField | undefined) => setView({ classId, missing, page: 1 }),
    [setView],
  )

  const classId = view.classId
  const dormId = view.dormId
  const tag = view.tag
  const gender = view.gender
  const status: StudentStatus | '' = view.status
  const sortBy = view.sortBy
  const missing = view.missing
  const pointMode = view.pointMode
  const wafaMode = view.wafaMode

  const [showAdvanced, setShowAdvanced] = useState(() => countFilters(view) > 0)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [privacy, setPrivacy] = useState(false)

  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [bulkPhotoOpen, setBulkPhotoOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [exportScope, setExportScope] = useState<'filtered' | 'selected'>('filtered')
  const [moveOpen, setMoveOpen] = useState(false)
  const [graduateOpen, setGraduateOpen] = useState(false)
  const [waOpen, setWaOpen] = useState(false)
  /** 'selection' = kartu untuk semua siswa terpilih; Student = kartu satu siswa dari aksi baris */
  const [cardStudents, setCardStudents] = useState<Student[] | null>(null)
  const [bulkCardOpen, setBulkCardOpen] = useState(false)
  const [labelOpen, setLabelOpen] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [editing, setEditing] = useState<Student | null>(null)
  const [detail, setDetail] = useState<Student | null>(null)

  const classesQuery = useClassesBrief()
  const dormsQuery = useDorms()
  const statsQuery = useStudentStats()

  // Pola Esceha.id: fetch semua santri aktif SEKALI (volume ratusan), lalu
  // filter + sort + paginate di memori — klik sort/filter terasa instan
  // karena tidak ada round-trip jaringan per klik.
  const studentsQuery = useStudents({ page: 1, pageSize: 1000 })
  const allStudents = useMemo(() => studentsQuery.data?.data ?? [], [studentsQuery.data])
  const isRefreshing = studentsQuery.isFetching || statsQuery.isFetching

  // Total dari server — untuk mendeteksi daftar terpotong batas 1000
  const totalActive = studentsQuery.data?.total ?? 0
  const isTruncated = totalActive > allStudents.length

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds])
  const selectedStudents = useMemo(
    () => allStudents.filter((s) => selectedIdSet.has(s.id)),
    [allStudents, selectedIdSet],
  )
  const alreadyPinned = selectedStudents.filter((s) => s.has_pin).length

  // D2: Kumpulan seluruh tag siswa untuk filter lanjutan
  const tagOptions = useMemo(() => {
    const set = new Set<string>()
    for (const s of allStudents) {
      for (const t of s.tags ?? []) set.add(t)
    }
    return Array.from(set).sort().map((t) => ({ value: t, label: t }))
  }, [allStudents])

  // D1: Jumlah siswa aktif yang belum punya PIN portal wali
  const noPinCount = useMemo(
    () => allStudents.filter((s) => s.status === 'active' && !s.has_pin).length,
    [allStudents],
  )

  // Jumlah santri aktif yang belum pernah dicatat ujian Wafa
  const noWafaCount = useMemo(
    () => allStudents.filter((s) => s.status === 'active' && !s.wafa_level).length,
    [allStudents],
  )

  const rows = useMemo(() => {
    const data = allStudents.filter((s) =>
      matchesStudentList(s, {
        search: debouncedSearch,
        classId,
        dormId,
        tag,
        gender,
        status: status || undefined,
        missing,
        pointMode,
        wafaMode,
      }),
    )

    const cmpName = (a: Student, b: Student) => a.name.localeCompare(b.name, 'id')
    // numeric: true agar kelas urut alami (8A < 9A < 10A, bukan 10A < 8A)
    const cmpClass = (a: Student, b: Student) =>
      (a.classes?.name ?? '').localeCompare(b.classes?.name ?? '', 'id', { numeric: true }) ||
      cmpName(a, b)
    const cmpStatus = (a: Student, b: Student) =>
      STUDENT_STATUS_META[a.status].label.localeCompare(
        STUDENT_STATUS_META[b.status].label,
        'id',
      ) || cmpName(a, b)
    const cmpPoints = (a: Student, b: Student) =>
      a.total_points - b.total_points || cmpName(a, b)
    const cmpUpdated = (a: Student, b: Student) =>
      (b.updated_at ?? '').localeCompare(a.updated_at ?? '') || cmpName(a, b)

    const comparators: Record<SortOption, (a: Student, b: Student) => number> = {
      name_asc: cmpName,
      name_desc: (a, b) => cmpName(b, a),
      class_asc: cmpClass,
      class_desc: (a, b) => cmpClass(b, a),
      status_asc: cmpStatus,
      status_desc: (a, b) => cmpStatus(b, a),
      points_asc: cmpPoints,
      points_desc: (a, b) => cmpPoints(b, a),
      updated_desc: cmpUpdated,
      graduated_desc: (a, b) =>
        (b.graduated_at ?? '').localeCompare(a.graduated_at ?? '') || cmpName(a, b),
      graduated_asc: (a, b) =>
        (a.graduated_at ?? '').localeCompare(b.graduated_at ?? '') || cmpName(a, b),
      year_desc: (a, b) => (b.graduation_year ?? 0) - (a.graduation_year ?? 0) || cmpName(a, b),
      year_asc: (a, b) => (a.graduation_year ?? 0) - (b.graduation_year ?? 0) || cmpName(a, b),
    }
    return [...data].sort(comparators[sortBy ?? 'name_asc'])
  }, [allStudents, debouncedSearch, classId, dormId, tag, gender, status, missing, pointMode, wafaMode, sortBy])

  // ── Tampilan tersimpan (localStorage per pengguna) ────────────────────────
  const { profile } = useProfile()
  const userId = profile?.id
  const [savedViews, setSavedViews] = useState(() => loadSavedViews(userId))
  // Profil datang async: saat id berubah, muat ulang daftar. Disesuaikan saat
  // render (pola resmi React), bukan lewat effect, agar tidak ada render ganda.
  const [viewsOwner, setViewsOwner] = useState(userId)
  if (viewsOwner !== userId) {
    setViewsOwner(userId)
    setSavedViews(loadSavedViews(userId))
  }
  const [saveViewOpen, setSaveViewOpen] = useState(false)

  const saveView = useCallback(
    (name: string) => {
      if (!userId) return
      setSavedViews(saveSavedView(userId, name, serializeListView(view).toString()))
      setSaveViewOpen(false)
    },
    [userId, view],
  )
  const removeView = useCallback(
    (id: string) => {
      if (!userId) return
      setSavedViews(deleteSavedView(userId, id))
    },
    [userId],
  )

  // Pagination mengikuti URL: `resetPage` tidak lagi dipanggil terpisah karena
  // setiap setter filter sudah menyetel `page: 1` dalam satu tulisan.
  const handlePageChange = useCallback((page: number) => setView({ page }), [setView])

  const pg = useTablePagination(rows.length, {
    label: 'santri',
    page: view.page,
    onPageChange: handlePageChange,
  })

  // Pagination client-side — slice dari hasil filter+sort di memori
  const paginatedRows = useMemo(
    () => rows.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [rows, pg.page, pg.pageSize],
  )

  // A1: Ambil foto on-demand hanya untuk baris yang tampil (hindari payload base64 massal).
  const visibleIds = useMemo(() => paginatedRows.map((r) => r.id), [paginatedRows])
  const photosQuery = useStudentPhotos(visibleIds)
  // Identitas stabil: `{}` baru tiap render tadinya mematikan useMemo kolom
  // tabel (photos ada di deps) sehingga seluruh model kolom dibangun ulang.
  const photos = photosQuery.data ?? EMPTY_PHOTOS

  // Jumlah filter lanjutan aktif — badge di tombol "Lainnya"
  const advFilterCount = useMemo(() => countFilters(view), [view])

  const clearSearch = useCallback(() => setSearch(''), [setSearch])

  // Chip memakai nilai input, bukan URL, agar chip hilang seketika saat dihapus
  // (URL baru menyusul setelah jeda).
  const filterChips = useMemo<FilterChip[]>(() => {
    const chips: { key: string; label: string; onClear: () => void }[] = []
    if (search.trim())
      chips.push({
        key: 'search',
        label: `Cari: "${search.trim()}"`,
        onClear: clearSearch,
      })
    if (classId) {
      const name = classesQuery.data?.find((c) => c.id === classId)?.name
      chips.push({
        key: 'class',
        label: `Kelas: ${name ?? classId}`,
        onClear: () => setClassId(undefined),
      })
    }
    if (dormId) {
      const name = dormsQuery.data?.find((d) => d.id === dormId)?.name
      chips.push({
        key: 'dorm',
        label: `Asrama: ${name ?? dormId}`,
        onClear: () => setDormId(undefined),
      })
    }
    if (tag) {
      chips.push({
        key: 'tag',
        label: `Label: ${tag}`,
        onClear: () => setTag(undefined),
      })
    }
    if (sortBy) {
      const label = SORT_OPTIONS.find((o) => o.value === sortBy)?.label
      chips.push({
        key: 'sort',
        label: `Urut: ${label ?? sortBy}`,
        onClear: () => setSortBy(undefined),
      })
    }
    if (missing)
      chips.push({
        key: 'missing',
        label: MISSING_OPTIONS.find((o) => o.value === missing)?.label ?? '',
        onClear: () => setMissing(undefined),
      })
    if (pointMode)
      chips.push({
        key: 'points',
        label: POINT_OPTIONS.find((o) => o.value === pointMode)?.label ?? '',
        onClear: () => setPointMode(undefined),
      })
    if (wafaMode)
      chips.push({
        key: 'wafa',
        label: WAFA_OPTIONS.find((o) => o.value === wafaMode)?.label ?? '',
        onClear: () => setWafaMode(undefined),
      })
    if (status !== 'active')
      chips.push({
        key: 'status',
        label: `Status: ${STUDENT_STATUS_META[status].label}`,
        onClear: () => setStatus('active'),
      })
    return chips
  }, [
    search, classId, dormId, tag, sortBy, missing, pointMode, wafaMode, status,
    classesQuery.data, dormsQuery.data, clearSearch, setClassId, setDormId, setTag, setSortBy,
    setMissing, setPointMode, setWafaMode, setStatus,
  ])

  // Kembalikan semua filter ke awal, pertahankan `tab`/`student` di URL.
  const clearFilters = useCallback(() => {
    try {
      localStorage.removeItem(STUDENT_VIEW_STORAGE_KEY)
    } catch {
      // abaikan: URL tetap dibersihkan di bawah
    }
    setSearchParams(serializeListView(defaultView(), searchParams), {
      replace: true,
      preventScrollReset: true,
    })
  }, [searchParams, setSearchParams])

  // Terapkan tampilan tersimpan: query-nya sudah berbentuk parameter daftar ini.
  const applyQuery = useCallback(
    (query: string) => {
      setSearchParams(serializeListView(parseListView(new URLSearchParams(query)), searchParams), {
        replace: true,
        preventScrollReset: true,
      })
    },
    [searchParams, setSearchParams],
  )

  // Sinkron dengan toggleSelectAll & dropdown pilihan tabel: semua baris hasil filter
  const allFilteredSelected = useMemo(
    () => rows.length > 0 && rows.every((r) => selectedIdSet.has(r.id)),
    [rows, selectedIdSet],
  )

  return {
    // Filter state
    search, setSearch, debouncedSearch,
    classId, setClassId, dormId, setDormId, tag, setTag,
    gender, setGender, status, setStatus,
    sortBy, setSortBy, missing, setMissing, pointMode, setPointMode,
    wafaMode, setWafaMode,
    setClassAndMissing,
    showAdvanced, setShowAdvanced, selectedIds, setSelectedIds, privacy, setPrivacy,
    // Tampilan berbasis URL (dipakai untuk simpan/terapkan tampilan)
    view, applyQuery, clearFilters,
    savedViews, saveViewOpen, setSaveViewOpen, saveView, removeView,
    // Modal & seleksi
    formOpen, setFormOpen, importOpen, setImportOpen,
    resetOpen, setResetOpen, bulkPhotoOpen, setBulkPhotoOpen,
    exportOpen, setExportOpen, exportScope, setExportScope,
    moveOpen, setMoveOpen, graduateOpen, setGraduateOpen,
    waOpen, setWaOpen,
    cardStudents, setCardStudents, bulkCardOpen, setBulkCardOpen,
    labelOpen, setLabelOpen,
    scanOpen, setScanOpen, editing, setEditing, detail, setDetail,
    // Query
    classesQuery, dormsQuery, statsQuery, studentsQuery,
    // Data turunan
    allStudents, isRefreshing, totalActive, isTruncated,
    selectedIdSet, selectedStudents, alreadyPinned,
    tagOptions, noPinCount, noWafaCount, rows, pg, paginatedRows, photos,
    advFilterCount, filterChips, allFilteredSelected,
  }
}
