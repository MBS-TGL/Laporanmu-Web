import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useDebounce } from '../../shared/hooks/useDebounce'
import {
  App,
  Button,
  Card,
  Dropdown,
  Empty,
  Grid,
  Input,
  Segmented,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
  theme,
  type MenuProps,
  type TableColumnsType,
} from 'antd'
import {
  ArrowLeftOutlined,
  CheckOutlined,
  CompressOutlined,
  DownOutlined,
  DownloadOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
  LockOutlined,
  PrinterOutlined,
  SearchOutlined,
  SettingOutlined,
  UnlockOutlined,
  UserOutlined,
  ZoomInOutlined,
  ZoomOutOutlined,
} from '@ant-design/icons'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../shared/components/PageHeader'
import { usePermissions } from '../../shared/hooks/useProfile'
import { ExportModal, type ExportColumn } from '../../shared/export/ExportModal'
import { useAcademicYearsBrief } from '../classes/hooks'
import { SetupBar } from './components/SetupBar'
import {
  ORAL_GROUP_LABEL,
  applyCriterionLabels,
  calcAverage,
  criterionShortLabel,
  getCriteria,
  getOralProgram,
  getPredicate,
  getScoreWithFallback,
  isComplete,
  isTahfidzKey,
  normalizeOralJuz,
  MONTH_NAMES,
  oralGroupOf,
  REPORT_CARD_TYPE_LABEL,
} from './constants'
import type { Criterion } from './constants'
import {
  buildReportNumber,
  buildVerifyUrl,
  toPrintMonthly,
  toPrintSemester,
  toPrintSettings,
  toPrintStudent,
} from './print/adapters'
import { toPrintHalaqah } from './print/halaqah'
import { useAssessments, useSetAssessmentFinalization } from '../halaqah/hooks'
import { fetchActivityGradesByStudents } from '../extracurricular/api'
import { mergeEkskulRows } from './ekskulRows'
import { getPrintCriteria, getPrintCriteriaForJuz, getPrintFlags } from './print/criteria'
import { resolvePrintLabels } from './print/resolveLabels'
import { DEFAULT_REPORT_LABELS } from './print/labels'
import {
  loadLayoutConfig,
  saveLayoutConfig,
  type LayoutConfig,
} from './print/layout'
import { LayoutSettings } from './print/LayoutSettings'
import { PrintCard } from './print/PrintCard'
import { PageMarkers } from './PageMarkers'
import { pageCountOf } from './pageCount'
import { printCards } from './print/printDocument'
import { toV1ReportType } from './print/predicates'
import {
  useFinalizeReports,
  useMonthlyRows,
  useMonthlySnapshotsByClass,
  useReportAchievements,
  useReportCardClasses,
  useReportCardStudents,
  useSchoolSettings,
  useSemesterRows,
  useSemesterSnapshotsByClass,
  useUnfinalizeReports,
} from './hooks'
import { buildReportSnapshot, readSnapshot, resolveOralJuz } from './snapshot'
import { achievementTextByStudent, resolveReportAchievementText } from './reportAchievements'
import { rankAverages } from './ranking'
import type { EkskulRow, ReportCardStudent, ReportCardType, SemesterType } from './types'
import {
  fetchClassCocurricularMeetings,
  fetchCocurricularDims,
  fetchCocurricularScores,
  type CocurricularScoreRow,
} from '../documents/api'
import {
  buildRaporCocurricularRows,
  type RaporCocurricularRow,
} from '../documents/raporCocurricular'

type ViewMode = 'card' | 'rekap'
type StatusFilter = 'all' | 'complete' | 'incomplete'

const REPORT_CARD_TYPES = Object.keys(REPORT_CARD_TYPE_LABEL) as ReportCardType[]

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable
  )
}

function initialsOf(name: string): string {
  const words = name.split(' ').filter(Boolean).slice(0, 2)
  return words.map((word) => word[0]).join('').toUpperCase() || '?'
}

// Kolom rekap digabung per kelompok (Materi/Tahfidz/Praktik) untuk lisan;
// tipe lain tetap datar (groupOf mengembalikan null).
function buildRekapColumns(
  criteria: Criterion[],
  scoresByStudent: Map<string, Record<string, number | null>>,
  groupOf: (criterion: Criterion) => string | null,
): TableColumnsType<ReportCardStudent> {
  const cell = (criterion: Criterion): TableColumnsType<ReportCardStudent>[number] => ({
    title: criterionShortLabel(criterion),
    key: criterion.key,
    width: 86,
    render: (_: unknown, row: ReportCardStudent) =>
      scoresByStudent.get(row.id)?.[criterion.key] ?? '—',
  })
  const groups: { title: string; items: Criterion[] }[] = []
  for (const criterion of criteria) {
    const title = groupOf(criterion)
    if (title === null) {
      groups.push({ title: '', items: [criterion] })
      continue
    }
    const last = groups[groups.length - 1]
    if (last && last.title === title) last.items.push(criterion)
    else groups.push({ title, items: [criterion] })
  }
  return groups.map((group) =>
    group.title === ''
      ? cell(group.items[0])
      : {
          title: group.title,
          key: group.title,
          children: group.items.map(cell),
        },
  )
}

/**
 * Jumlah batas halaman yang digambar di pratinjau. Rapor dengan 11 baris juz
 * bisa melewati dua halaman; empat sudah lebih dari cukup dan mencegah garis
 * tak berujung bila ada data aneh.
 */
const MAX_PREVIEW_PAGES = 4

export function PreviewPage() {
  const { message, modal } = App.useApp()
  const { canWrite, canDelete } = usePermissions()
  const { classId = '' } = useParams()
  const [searchParams] = useSearchParams()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = screens.md === false

  const [view, setView] = useState<ViewMode>('card')
  const [search, setSearch] = useState('')
  // Input tetap responsif; yang ditunda hanya nilainya. Tanpa ini, setiap
  // ketikan menjalankan ulang dua pass O(santri × kriteria) di bawah.
  const debouncedSearch = useDebounce(search, 250)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [zoomModes, setZoomModes] = useState<Record<string, 'fit' | 'custom'>>({})
  const [fitZoom, setFitZoom] = useState(0.65)
  const [customZooms, setCustomZooms] = useState<Record<string, number>>({})
  const [printTarget, setPrintTarget] = useState<'all' | string | null>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const [langOverride, setLangOverride] = useState<'id' | 'ar' | null>(null)
  const [pageSize, setPageSize] = useState<'a4' | 'f4'>('f4')
  const [signMode, setSignMode] = useState<'basah' | 'qrcode'>('basah')
  const [layoutConfig, setLayoutConfig] = useState<LayoutConfig>(loadLayoutConfig)
  const [layoutOpen, setLayoutOpen] = useState(false)
  const [focusMode, setFocusMode] = useState(false)
  const [panelHeight, setPanelHeight] = useState(640)
  const listRef = useRef<HTMLDivElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  // Tinggi kartu rapor yang sudah dirender (belum diskalakan). Dipakai memberi
  // tinggi wadah pratinjau, karena transform tidak mengubah layout.
  const cardInnerRef = useRef<HTMLDivElement>(null)
  const [cardHeight, setCardHeight] = useState(0)
  const panelsRef = useRef<HTMLDivElement>(null)
  const printRef = useRef<HTMLDivElement>(null)

  const PAGE_WIDTH = pageSize === 'f4' ? 813 : 794
  const PAGE_HEIGHT = pageSize === 'f4' ? 1247 : 1123

  const typeRaw = searchParams.get('type')
  const type: ReportCardType =
    typeRaw && (REPORT_CARD_TYPES as string[]).includes(typeRaw)
      ? (typeRaw as ReportCardType)
      : 'monthly'
  const month = Number(searchParams.get('month')) || new Date().getMonth() + 1
  const year = Number(searchParams.get('year')) || new Date().getFullYear()
  const semester = (searchParams.get('semester') === '2' ? 2 : 1) as 1 | 2
  const ay = searchParams.get('ay') ?? ''
  const musyrif = searchParams.get('musyrif') ?? ''
  const isExamPreview = type === 'pondok_oral' || type === 'pondok_subject'

  const classesQuery = useReportCardClasses()
  const classRow = (classesQuery.data ?? []).find((c) => c.id === classId)
  const grade = classRow?.grade ?? null

  const studentsQuery = useReportCardStudents(classId || undefined)
  const currentStudents = useMemo(() => studentsQuery.data ?? [], [studentsQuery.data])

  const isMonthly = type === 'monthly'
  const schoolQuery = useSchoolSettings()
  const yearsQuery = useAcademicYearsBrief()
  const activeYear = (yearsQuery.data ?? []).find((y) => y.is_active)
  const effectiveAy = ay || activeYear?.id || ''
  const selectedYear = (yearsQuery.data ?? []).find((y) => y.id === effectiveAy)
  const yearName = selectedYear?.name

  // Roster dibekukan saat finalisasi. Bila ada, daftar itu yang dipakai agar
  // santri yang sudah pindah/keluar tetap muncul di arsip periode lama.
  const monthlySnapshotsQuery = useMonthlySnapshotsByClass(
    isMonthly ? classId || null : null,
    month,
    year,
  )
  const semesterSnapshotsQuery = useSemesterSnapshotsByClass(
    isMonthly ? null : classId || null,
    type as SemesterType,
    semester,
    effectiveAy || null,
  )
  const roster = useMemo(() => {
    const rows = isMonthly ? monthlySnapshotsQuery.data : semesterSnapshotsQuery.data
    for (const row of rows ?? []) {
      const snapshot = readSnapshot(row.snapshot)
      if (snapshot?.roster && snapshot.roster.length > 0) return snapshot.roster
    }
    return null
  }, [isMonthly, monthlySnapshotsQuery.data, semesterSnapshotsQuery.data])

  const students = useMemo(() => {
    if (!roster) return currentStudents
    const currentById = new Map(currentStudents.map((s) => [s.id, s]))
    return roster.map((s) => currentById.get(s.id) ?? s)
  }, [currentStudents, roster])
  const studentIds = useMemo(() => students.map((s) => s.id), [students])

  const monthlyQuery = useMonthlyRows(studentIds, month, year)
  const semesterQuery = useSemesterRows(studentIds, type as SemesterType, semester, effectiveAy || undefined)

  const finalizeMutation = useFinalizeReports()
  const unfinalizeMutation = useUnfinalizeReports()
  const setHalaqahFinalization = useSetAssessmentFinalization()

  const monthlyById = useMemo(
    () => new Map((monthlyQuery.data ?? []).map((r) => [r.student_id, r])),
    [monthlyQuery.data],
  )
  const semesterById = useMemo(
    () => new Map((semesterQuery.data ?? []).map((r) => [r.student_id, r])),
    [semesterQuery.data],
  )

  // Prestasi terstruktur dari Rekap Prestasi untuk periode rapor terpilih.
  // Hanya bulanan & Umum yang mencetak blok pendukung (termasuk Prestasi).
  const reportAchievementsQuery = useReportAchievements(
    isMonthly || type === 'general' ? studentIds : [],
    isMonthly ? { month, year } : { academicYearId: effectiveAy },
    isMonthly || (type === 'general' && Boolean(effectiveAy)),
  )
  const achievementTexts = useMemo(
    () => achievementTextByStudent(reportAchievementsQuery.data ?? []),
    [reportAchievementsQuery.data],
  )
  const liveAchievementText = (studentId: string): string | null =>
    achievementTexts.get(studentId) ??
    (isMonthly ? monthlyById.get(studentId)?.achievements ?? null : null)

  // Penilaian halaqah untuk santri di kelas ini. `enabled` mencegah query
  // berjalan tanpa tahun ajaran: penilaian bersifat per semester PER TAHUN,
  // jadi tanpa tahun ia akan mencampur periode lain.
  const halaqahQuery = useAssessments(
    { academicYearId: effectiveAy, semester, studentIds },
    { enabled: Boolean(effectiveAy) && studentIds.length > 0 },
  )
  const halaqahByStudent = useMemo(
    () => new Map((halaqahQuery.data ?? []).map((row) => [row.student_id, row])),
    [halaqahQuery.data],
  )

  const savedMusyrif =
    (isMonthly
      ? (monthlyQuery.data ?? []).find((r) => r.musyrif_name)?.musyrif_name
      : (semesterQuery.data ?? []).find((r) => r.musyrif_name)?.musyrif_name) ?? null
  const musyrifName = musyrif || savedMusyrif || classRow?.homeroom_employee?.name || null

  const printSettings = toPrintSettings(schoolQuery.data ?? null)
  const resolvedLabels = resolvePrintLabels(printSettings, toV1ReportType(type))
  const criteriaLabels = resolvedLabels.criteria_labels
  const criteria = applyCriterionLabels(getCriteria(type, grade, classRow?.name), criteriaLabels)
  const classNameLabel = classRow?.name ?? '—'
  // Bahasa kartu mengikuti program kelas; override manual tetap lewat Segmented.
  const lang = langOverride ?? (getOralProgram(classRow?.name) === 'regular' ? 'id' : 'ar')
  const period = isMonthly
    ? `${MONTH_NAMES[month - 1]} ${year}`
    : `Semester ${semester} · ${yearName ?? 'Tahun Ajaran'}`

  // Capaian juz per santri untuk rapor lisan. Dipakai mengganti daftar kriteria
  // kelas dengan juz milik santri saat mencetak dan menghitung kelengkapan.
  const oralJuzByStudent = useMemo(() => {
    const map = new Map<string, number[]>()
    if (type !== 'pondok_oral') return map
    for (const student of students) {
      const normalized = normalizeOralJuz(semesterById.get(student.id)?.extras?.oral_juz)
      if (normalized) map.set(student.id, normalized)
    }
    return map
  }, [type, students, semesterById])

  // Sama seperti peta nilai di bawah: fungsi biasa, bukan memo. Dipanggil di
  // dalam render yang sudah dihitung ulang saat data berubah.
  const getOralJuz = (studentId: string) => oralJuzByStudent.get(studentId)

  /**
   * Daftar kriteria per santri, di-cache per TANDA JUZ.
   *
   * `getPrintCriteria*` membangun array baru setiap panggilan. Dulu fungsi ini
   * dipanggil sekali per santri di dua pass terpisah, jadi 30 santri = 60
   * alokasi array per render. Dengan cache ini jumlahnya turun menjadi jumlah
   * juz unik (biasanya satu, paling banyak beberapa).
   */
  const criteriaCache = new Map<string, ReturnType<typeof getPrintCriteria>>()
  const criteriaForStudent = (studentId: string) => {
    const juz = getOralJuz(studentId)
    const cacheKey = juz ? juz.join(',') : '*'
    const cached = criteriaCache.get(cacheKey)
    if (cached) return cached
    const built = juz
      ? getPrintCriteriaForJuz(type, grade, classRow?.name, juz, criteriaLabels)
      : getPrintCriteria(type, grade, classRow?.name, criteriaLabels)
    criteriaCache.set(cacheKey, built)
    return built
  }

  // Posisi santri dalam daftar, untuk nomor urut. Dulu `students.indexOf(row)`
  // dipanggil di dalam render setiap baris → O(n²) dan berjalan tiap render.
  const indexById = new Map<string, number>()
  students.forEach((student, index) => indexById.set(student.id, index))

  const scoresByStudent = new Map<string, Record<string, number | null>>()
  for (const student of students) {
    const scores: Record<string, number | null> = {}
    const saved = semesterById.get(student.id)?.scores ?? {}
    for (const criterion of criteriaForStudent(student.id)) {
      scores[criterion.key] = isMonthly
        ? (((monthlyById.get(student.id) as unknown as Record<string, number | null> | undefined)?.[
            criterion.key
          ]) ?? null)
        : getScoreWithFallback(saved, criterion.key)
    }
    scoresByStudent.set(student.id, scores)
  }
  const completeById = new Map<string, boolean>()
  for (const student of students) {
    const juz = oralJuzByStudent.get(student.id)
    completeById.set(
      student.id,
      isComplete(
        type,
        scoresByStudent.get(student.id) ?? {},
        grade,
        classRow?.name,
        undefined,
        juz ? { oral_juz: juz } : null,
      ),
    )
  }

  // Rata-rata per santri dipakai dua kali (rekap & peringkat rapor tulis).
  // Dihitung sekali agar angka di layar dan di kertas tidak mungkin berbeda.
  const averageById = new Map<string, number | null>()
  for (const student of students) {
    const juz = oralJuzByStudent.get(student.id)
    averageById.set(
      student.id,
      calcAverage(
        type,
        scoresByStudent.get(student.id) ?? {},
        grade,
        classRow?.name,
        undefined,
        juz ? { oral_juz: juz } : null,
      ),
    )
  }
  // Peringkat hanya dicetak pada rapor Ujian Tulis, dihitung dari seluruh
  // kelas (bukan hasil pencarian) supaya peringkat tidak berubah saat difilter.
  const rankById =
    type === 'pondok_subject'
      ? rankAverages(
          students.map((student) => ({
            id: student.id,
            average: averageById.get(student.id) ?? null,
          })),
        )
      : new Map<string, number>()

  const completedCount = students.reduce(
    (count, student) => count + (completeById.get(student.id) ? 1 : 0),
    0,
  )
  const incompleteCount = students.length - completedCount

  const query = debouncedSearch.trim().toLowerCase()
  const filteredStudents = students.filter((student) => {
    const complete = completeById.get(student.id) ?? false
    if (statusFilter === 'complete' && !complete) return false
    if (statusFilter === 'incomplete' && complete) return false
    if (!query) return true
    return (
      student.name.toLowerCase().includes(query) ||
      student.registration_code.toLowerCase().includes(query)
    )
  })

  const selectedStudent =
    filteredStudents.find((student) => student.id === selectedId) ?? filteredStudents[0] ?? null

  const filteredRef = useRef(filteredStudents)
  const selectedRef = useRef(selectedStudent)
  useEffect(() => {
    filteredRef.current = filteredStudents
    selectedRef.current = selectedStudent
  })

  const v1Type = toV1ReportType(type)
  const printFlags = getPrintFlags(type)
  const reportPrefix = resolvedLabels.report_number_prefix || DEFAULT_REPORT_LABELS.report_number_prefix

  const periodRows = isMonthly ? (monthlyQuery.data ?? []) : (semesterQuery.data ?? [])
  const finalizedCount = periodRows.filter((row) => row.finalized_at).length
  const allFinalized = students.length > 0 && finalizedCount >= students.length

  const cocurricularQuery = useQuery({
    queryKey: ['official-rapor-cocurricular', classId, effectiveAy, semester],
    queryFn: async () => {
      const semesterType = semester === 1 ? 'Odd' : 'Even'
      const [dims, semesterRows, meetingRows] = await Promise.all([
        fetchCocurricularDims(),
        fetchCocurricularScores(classId!, effectiveAy, semesterType),
        fetchClassCocurricularMeetings(classId!, effectiveAy, semesterType),
      ])
      const semesterByStudent = new Map<string, CocurricularScoreRow[]>()
      for (const row of semesterRows) {
        const list = semesterByStudent.get(row.student_id) ?? []
        list.push(row)
        semesterByStudent.set(row.student_id, list)
      }
      const meetingByStudent = new Map<string, CocurricularScoreRow[]>()
      for (const row of meetingRows) {
        const list = meetingByStudent.get(row.student_id) ?? []
        list.push(row)
        meetingByStudent.set(row.student_id, list)
      }
      const result = new Map<string, RaporCocurricularRow[]>()
      for (const studentId of new Set([
        ...semesterByStudent.keys(),
        ...meetingByStudent.keys(),
      ])) {
        result.set(
          studentId,
          buildRaporCocurricularRows(
            dims,
            semesterByStudent.get(studentId) ?? [],
            meetingByStudent.get(studentId) ?? [],
          ),
        )
      }
      return result
    },
    enabled: Boolean(classId && effectiveAy) && !isMonthly && v1Type === 'umum',
  })

  // Predikat & deskripsi ekstrakurikuler live per santri — sumber dari modul
  // Ekstrakurikuler untuk rapor umum; baris tersimpan tetap dipertahankan.
  const ekskulGradesQuery = useQuery({
    queryKey: ['activity', 'grades-by-students', [...studentIds].sort()],
    queryFn: () => fetchActivityGradesByStudents(studentIds),
    enabled: studentIds.length > 0 && !isMonthly && v1Type === 'umum',
  })
  const liveEkskulByStudent = useMemo(() => {
    const map = new Map<string, EkskulRow[]>()
    for (const row of ekskulGradesQuery.data ?? []) {
      if (!row.activity?.name) continue
      const list = map.get(row.student_id) ?? []
      list.push({
        name: row.activity.name,
        predicate: row.predicate ?? null,
        note: row.note ?? '',
      })
      map.set(row.student_id, list)
    }
    return map
  }, [ekskulGradesQuery.data])

  const handleFinalize = () => {
    if (!canWrite || students.length === 0) return
    modal.confirm({
      title: 'Finalkan rapor periode ini?',
      content: `${students.length} rapor akan dikunci dengan snapshot tampilan saat ini. Setelah final, rapor tidak dapat diedit kecuali dibuka kembali oleh admin.`,
      okText: 'Finalkan',
      cancelText: 'Batal',
      onOk: async () => {
        const snapshot = buildReportSnapshot({
          settings: printSettings,
          className: classNameLabel,
          grade,
          // Capaian juz ikut dibekukan: baris "Tahfidz Juz N" tercetak di rapor,
          // jadi mengubahnya setelah finalisasi tidak boleh mengubah arsip.
          oralJuz: Object.fromEntries(oralJuzByStudent),
          // Prestasi turunan Rekap Prestasi ikut dibekukan agar cetak ulang
          // rapor final tidak berubah saat prestasi ditambah/diarsipkan.
          achievements: Object.fromEntries(
            students.map((student) => [student.id, liveAchievementText(student.id) ?? '']),
          ),
          academicYear: yearName ?? '',
          musyrif: musyrifName,
          criteriaLabels,
          roster: students,
        })
        try {
          const count = await finalizeMutation.mutateAsync(
            isMonthly
              ? { kind: 'monthly', studentIds, snapshot, month, year }
              : {
                  kind: 'semester',
                  studentIds,
                  snapshot,
                  semester,
                  academicYearId: effectiveAy,
                  reportType: type as SemesterType,
                },
          )
          // Tabel halaqah ikut tercetak di rapor ini, jadi penilaiannya ikut
          // dikunci pada saat yang sama agar arsip tidak berubah belakangan.
          if (effectiveAy) {
            await setHalaqahFinalization.mutateAsync({
              studentIds,
              semester,
              academicYearId: effectiveAy,
              finalize: true,
            })
          }
          message.success(`${count} rapor difinalkan`)
        } catch (err) {
          message.error((err as Error).message || 'Gagal memfinalkan rapor')
        }
      },
    })
  }

  const handleUnfinalize = () => {
    if (!canDelete || finalizedCount === 0) return
    modal.confirm({
      title: 'Buka finalisasi rapor periode ini?',
      content: `${finalizedCount} rapor akan dibuka kembali dan bisa diedit. Snapshot tampilan akan dihapus.`,
      okText: 'Buka Finalisasi',
      okButtonProps: { danger: true },
      cancelText: 'Batal',
      onOk: async () => {
        try {
          const count = await unfinalizeMutation.mutateAsync(
            isMonthly
              ? { kind: 'monthly', studentIds, month, year }
              : {
                  kind: 'semester',
                  studentIds,
                  semester,
                  academicYearId: effectiveAy,
                  reportType: type as SemesterType,
                },
          )
          if (effectiveAy) {
            await setHalaqahFinalization.mutateAsync({
              studentIds,
              semester,
              academicYearId: effectiveAy,
              finalize: false,
            })
          }
          message.success(`${count} rapor dibuka kembali`)
        } catch (err) {
          message.error((err as Error).message || 'Gagal membuka finalisasi')
        }
      },
    })
  }

  const cardProps = (student: ReportCardStudent) => {
    // `students.findIndex` per kartu = O(n²) saat mencetak satu kelas penuh.
    // `indexById` sudah dibangun sekali di atas.
    const studentIndex = (indexById.get(student.id) ?? 0) + 1
    const savedRow = isMonthly ? monthlyById.get(student.id) : semesterById.get(student.id)
    const snapshot = readSnapshot(savedRow?.snapshot)
    const cardSettings = snapshot?.settings ?? printSettings
    const cardLabels = snapshot ? resolvePrintLabels(cardSettings, v1Type) : resolvedLabels
    // Rapor lisan: juz mengikuti capaian santri. `resolveOralJuz` memenangkan
    // snapshot, sehingga rapor yang sudah difinalkan tetap mencetak juz yang
    // dibekukan meskipun capaian terbaru diubah. Snapshot lama tanpa `oralJuz`
    // memakai data live, persis perilaku sebelumnya.
    const studentJuz = resolveOralJuz(snapshot, student.id, oralJuzByStudent.get(student.id))
    const cardCriteria = snapshot
      ? studentJuz
        ? getPrintCriteriaForJuz(type, grade, snapshot.className, studentJuz, cardLabels.criteria_labels)
        : getPrintCriteria(type, grade, snapshot.className, cardLabels.criteria_labels)
      : criteriaForStudent(student.id)
    const cardClassName = snapshot?.className ?? classNameLabel
    const cardYear = snapshot?.academicYear ?? yearName ?? ''
    const cardGrade = snapshot ? (snapshot.grade ?? null) : grade
    const cardMusyrif = snapshot?.musyrif ?? musyrifName
    const payload = isMonthly
      ? toPrintMonthly(monthlyById.get(student.id) ?? null)
      : toPrintSemester(semesterById.get(student.id) ?? null)
    const achievementText = resolveReportAchievementText({
      hasSnapshot: Boolean(snapshot),
      snapshotAchievements: snapshot?.achievements,
      studentId: student.id,
      liveDerived: achievementTexts.get(student.id),
      legacyStored: isMonthly ? monthlyById.get(student.id)?.achievements : null,
    })
    const reportNo = buildReportNumber({
      prefix: reportPrefix,
      className: cardClassName,
      reportType: v1Type,
      month,
      year,
      semester,
      studentIndex,
    })
    const verifyUrl = buildVerifyUrl({
      studentId: student.id,
      reportNo,
      reportType: v1Type,
      dbReportType: type,
      semester,
      academicYearId: effectiveAy,
      appDomain: cardSettings.app_domain,
    })
    return {
      student: toPrintStudent(student),
      criteria: cardCriteria,
      scores: payload.scores,
      extra: { ...payload.extra, prestasi: achievementText ?? payload.extra.prestasi ?? null },
      cocurricular: cocurricularQuery.data?.get(student.id) ?? [],
      ekskul: isMonthly
        ? []
        : mergeEkskulRows(
            semesterById.get(student.id)?.extras?.ekskul,
            liveEkskulByStudent.get(student.id),
          ),
      // Grade dibekukan saat finalisasi supaya batas "Mengulang" (SMP vs SMA)
      // tidak bergeser bila santri sudah naik kelas saat rapor dicetak ulang.
      // Snapshot lama belum menyimpannya; untuk itu pakai grade sekarang.
      halaqah: toPrintHalaqah(
        halaqahByStudent.get(student.id) ?? null,
        cardGrade,
      ),
      settings: cardSettings,
      reportType: v1Type,
      flags: printFlags,
      bulan: month,
      year,
      semester,
      academicYear: cardYear,
      className: cardClassName,
      grade: cardGrade,
      musyrif: cardMusyrif,
      lang,
      pageSize,
      studentIndex,
      rank: rankById.get(student.id) ?? null,
      reportNo,
      verifyUrl,
      signMode,
      layoutConfig,
    }
  }

  const rekapColumns: TableColumnsType<ReportCardStudent> = [
    {
      title: 'No',
      key: 'no',
      width: 50,
      render: (_: unknown, row: ReportCardStudent) => (indexById.get(row.id) ?? 0) + 1,
    },
    { title: 'Nama', key: 'name', render: (_: unknown, row: ReportCardStudent) => row.name },
    ...buildRekapColumns(
      criteria,
      scoresByStudent,
      (criterion) => {
        const group = oralGroupOf(type, criterion)
        return group ? ORAL_GROUP_LABEL[group] : null
      },
    ),
    {
      title: 'Rata-rata',
      key: 'avg',
      width: 90,
      render: (_: unknown, row: ReportCardStudent) => {
        const average = averageById.get(row.id) ?? null
        return <Typography.Text strong>{average ?? '—'}</Typography.Text>
      },
    },
    {
      title: 'Predikat',
      key: 'pred',
      width: 130,
      render: (_: unknown, row: ReportCardStudent) => getPredicate(type, averageById.get(row.id) ?? null),
    },
  ]

  const exportColumns: ExportColumn<ReportCardStudent>[] = [
    { key: 'no', header: 'No', value: (row) => (indexById.get(row.id) ?? 0) + 1 },
    { key: 'name', header: 'Nama', value: (row) => row.name },
    ...criteria.map((criterion) => ({
      key: criterion.key,
      header: criterion.label,
      value: (row: ReportCardStudent) => {
        // Juz di luar capaian santri tidak diekspor sebagai sel kosong: kolomnya
        // hanya berlaku untuk santri yang memang menguji juz itu.
        const juz = getOralJuz(row.id)
        if (
          juz &&
          isTahfidzKey(criterion.key) &&
          !juz.includes(Number(criterion.key.replace('tahfidz_juz_', '')))
        ) {
          return ''
        }
        return scoresByStudent.get(row.id)?.[criterion.key] ?? ''
      },
    })),
    {
      key: 'avg',
      header: 'Rata-rata',
      value: (row) => {
        const juz = getOralJuz(row.id)
        return (
          calcAverage(
            type,
            scoresByStudent.get(row.id) ?? {},
            grade,
            classRow?.name,
            undefined,
            juz ? { oral_juz: juz } : null,
          ) ?? ''
        )
      },
    },
    {
      key: 'pred',
      header: 'Predikat',
      value: (row) => getPredicate(type, averageById.get(row.id) ?? null),
    },
  ]

  const backPath = useMemo(() => {
    const sp = new URLSearchParams(searchParams)
    return `/report-cards/input/${classId}?${sp.toString()}`
  }, [searchParams, classId])

  // Rapor ujian default dibuka pada 100%, bukan Fit: pada panel selebar ini
  // mode Fit mengecilkan kartu sampai ~50%, sehingga terlihat jauh lebih kecil
  // dari file Excel. Rapor bulanan/umum tetap memakai Fit seperti sebelumnya.
  // Zoom disimpan per jenis rapor supaya nilainya tidak bocor antar jenis.
  const zoomMode = zoomModes[type] ?? (isExamPreview && !isMobile ? 'custom' : 'fit')
  const customZoom = customZooms[type] ?? (isExamPreview ? 1 : 0.65)
  const zoom = zoomMode === 'fit' ? fitZoom : customZoom
  const setZoomMode = (mode: 'fit' | 'custom') =>
    setZoomModes((prev) => ({ ...prev, [type]: mode }))
  const setZoom = (value: number) => {
    const next = Number(Math.max(0.3, Math.min(1.4, value)).toFixed(2))
    setZoomModes((prev) => ({ ...prev, [type]: 'custom' }))
    setCustomZooms((prev) => ({ ...prev, [type]: next }))
  }

  // Ukur tinggi kartu nyata. Rapor bisa memanjang (banyak baris juz), jadi
  // tingginya tidak boleh dianggap satu halaman tetap. ResizeObserver membuat
  // wadah ikut menyesuaikan saat isi atau zoom berubah.
  useEffect(() => {
    if (view !== 'card') return
    const element = cardInnerRef.current
    if (!element) return

    const measure = () => {
      // scrollHeight memakai ukuran layout (tidak terpengaruh transform).
      const height = element.scrollHeight
      if (height > 0) setCardHeight(height)
    }

    measure()
    // `measure()` langsung sering masih 0, dan satu frame pun belum tentu cukup:
    // kartu baru terpasang dan font Arab (Amiri) masih dimuat, sehingga tinggi
    // akhir belum final. Ukur lagi setelah font siap. Tanpa ini tinggi kartu
    // (dan jumlah halaman) baru benar setelah zoom diubah manual.
    const raf = requestAnimationFrame(measure)
    let cancelled = false
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) measure()
      })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      observer.disconnect()
    }
    // Bergantung pada SANTRI YANG TAMPIL, bukan `selectedId`: tanpa memilih
    // santri, `selectedId` tetap null sementara kartu pertama sudah dirender,
    // sehingga tinggi tidak pernah terukur dan penanda halaman tidak muncul.
  }, [view, zoom, selectedStudent?.id, pageSize, cardHeight])

  useEffect(() => {
    if (view !== 'card') return
    const element = previewRef.current
    if (!element) return

    const cardWidth = pageSize === 'f4' ? 813 : 794
    const updateFit = () => {
      const rect = element.getBoundingClientRect()
      const containerWidth = rect.width || element.clientWidth
      if (!containerWidth || containerWidth < 100) return

      const computed = window.getComputedStyle(element)
      const padL = parseFloat(computed.paddingLeft) || 16
      const padR = parseFloat(computed.paddingRight) || 16

      // Ruang efektif lebar dengan breathing room (seperti v1: padL, padR, 32px margin, faktor 0.96)
      const availableWidth = Math.max(200, containerWidth - padL - padR - 32)
      // v1 cap di 0.80 agar kartu terbingkai proporsional dan nyaman dibaca
      const calculated = Math.min(0.80, Math.max(0.35, (availableWidth / cardWidth) * 0.96))
      const rounded = Number(calculated.toFixed(2))
      setFitZoom(rounded)
    }

    // resize window bisa memicu puluhan event per detik; satukan ke satu
    // pengukuran per frame agar tidak membanjiri React di perangkat lambat.
    let resizeRaf = 0
    const scheduleFit = () => {
      if (resizeRaf) return
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0
        updateFit()
      })
    }
    const raf = requestAnimationFrame(updateFit)
    const observer = new ResizeObserver(updateFit)
    observer.observe(element)
    window.addEventListener('resize', scheduleFit)
    return () => {
      cancelAnimationFrame(raf)
      cancelAnimationFrame(resizeRaf)
      observer.disconnect()
      window.removeEventListener('resize', scheduleFit)
    }
  }, [view, isMobile, pageSize, focusMode])

  useEffect(() => {
    if (!focusMode) return
    const handler = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setFocusMode(false)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [focusMode])

  // Tinggi panel dihitung dari posisi panel sampai dasar viewport, bukan angka tetap,
  // agar sidebar dan area preview selalu mengisi layar tanpa scroll halaman luar.
  useEffect(() => {
    if (view !== 'card' || focusMode) return
    const element = panelsRef.current
    if (!element) return

    const measure = () => {
      const top = element.getBoundingClientRect().top
      // Minimal 680px agar daftar santri punya ruang untuk 10 baris yang nyaman.
      // Pada layar pendek, halaman boleh sedikit scroll daripada baris dipaksa rapat.
      setPanelHeight(Math.max(680, Math.round(window.innerHeight - top - 24)))
    }

    // Sama seperti fit zoom: satukan event resize ke satu frame.
    let resizeRaf = 0
    const scheduleMeasure = () => {
      if (resizeRaf) return
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0
        measure()
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    window.addEventListener('resize', scheduleMeasure)
    return () => {
      cancelAnimationFrame(resizeRaf)
      observer.disconnect()
      window.removeEventListener('resize', scheduleMeasure)
    }
  }, [view, focusMode, isMobile])

  useEffect(() => {
    if (!selectedStudent) return
    const element = listRef.current?.querySelector<HTMLElement>(
      `[data-student-id="${selectedStudent.id}"]`,
    )
    element?.scrollIntoView({ block: 'nearest' })
  }, [selectedStudent])

  useEffect(() => {
    if (view !== 'card') return
    const handler = (event: globalThis.KeyboardEvent) => {
      if (isTypingTarget(event.target)) return
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      const list = filteredRef.current
      if (list.length === 0) return
      event.preventDefault()
      const currentIndex = Math.max(
        0,
        list.findIndex((student) => student.id === selectedRef.current?.id),
      )
      const nextIndex =
        event.key === 'ArrowDown'
          ? (currentIndex + 1) % list.length
          : (currentIndex - 1 + list.length) % list.length
      setSelectedId(list[nextIndex].id)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [view])

  const printStudents =
    printTarget === 'all'
      ? filteredStudents
      : printTarget
        ? filteredStudents.filter((student) => student.id === printTarget)
        : []

  useEffect(() => {
    if (!printTarget) return
    // Kertas dicetak lewat iframe tersembunyi dengan CSS-nya sendiri, supaya
    // aturan @page global aplikasi (A4 + margin) tidak menimpa ukuran kertas raport.
    const nodes = printRef.current?.querySelectorAll<HTMLElement>('.raport-card')
    // Buang <style> dari klon: dokumen cetak sudah punya aturannya sendiri.
    const cardsHtml = nodes
      ? Array.from(nodes)
          .map((node) => {
            const clone = node.cloneNode(true) as HTMLElement
            clone.querySelectorAll('style').forEach((el) => el.remove())
            return clone.outerHTML
          })
          .join('')
      : ''
    if (cardsHtml) {
      const title = printTarget === 'all' ? `Rapor Kelas ${classNameLabel}` : 'Rapor'
      const opened = printCards({ cardsHtml, pageSize, title })
      if (!opened) message.warning('Gagal membuka dialog cetak. Coba lagi.')
    }
    // Reset lewat timer agar tidak setState sinkron di body effect.
    const timer = window.setTimeout(() => setPrintTarget(null), 0)
    return () => window.clearTimeout(timer)
  }, [printTarget, pageSize, classNameLabel, message])

  const handlePrintMenu: MenuProps['onClick'] = ({ key }) => {
    if (key === 'all') {
      if (filteredStudents.length === 0) return
      if (incompleteCount > 0) {
        modal.confirm({
          title: 'Ada santri yang belum lengkap',
          content: `${incompleteCount} dari ${filteredStudents.length} santri belum lengkap nilainya. Tetap cetak semua kartu?`,
          okText: 'Tetap Cetak',
          cancelText: 'Batal',
          okButtonProps: { danger: true },
          onOk: () => setPrintTarget('all'),
        })
        return
      }
      setPrintTarget('all')
      return
    }
    if (selectedStudent) setPrintTarget(selectedStudent.id)
  }

  const printMenu: MenuProps = {
    items: [
      {
        key: 'current',
        icon: <PrinterOutlined />,
        label: selectedStudent ? `Cetak kartu ini (${selectedStudent.name})` : 'Cetak kartu ini',
        disabled: !selectedStudent,
      },
      {
        key: 'all',
        icon: <PrinterOutlined />,
        label: `Cetak semua kartu (${filteredStudents.length})`,
        disabled: filteredStudents.length === 0,
      },
    ],
    onClick: handlePrintMenu,
  }

  const statusOptions: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: 'Semua' },
    { value: 'complete', label: 'Lengkap' },
    { value: 'incomplete', label: 'Belum' },
  ]

  return (
    <div>
      <PageHeader
        title="Pratinjau & Cetak Rapor"
        subtitle={
          classRow
            ? `Kelas ${classRow.name} · ${period} · ${students.length} santri · ${completedCount} terisi`
            : '...'
        }
        extra={
          <Space wrap>
            <Link to={backPath}>
              <Button icon={<ArrowLeftOutlined />}>Kembali ke Input</Button>
            </Link>
            <Button icon={<DownloadOutlined />} onClick={() => setExportOpen(true)}>
              Ekspor Rekap
            </Button>
            {canWrite && (
              <Button
                icon={<LockOutlined />}
                disabled={allFinalized || finalizeMutation.isPending}
                loading={finalizeMutation.isPending}
                onClick={handleFinalize}
              >
                {allFinalized ? 'Sudah Final' : 'Finalkan'}
              </Button>
            )}
            {canDelete && finalizedCount > 0 && (
              <Button
                icon={<UnlockOutlined />}
                loading={unfinalizeMutation.isPending}
                onClick={handleUnfinalize}
              >
                Buka Finalisasi
              </Button>
            )}
            <Dropdown menu={printMenu} trigger={['click']}>
              <Button type="primary" icon={<PrinterOutlined />}>
                Cetak <DownOutlined />
              </Button>
            </Dropdown>
          </Space>
        }
      />

      <div className="no-print">
        <SetupBar
          classId={classId}
          homeroomTeacherName={classRow?.homeroom_employee?.name ?? null}
        />
      </div>

      {students.length === 0 ? (
        <Card className="no-print">
          <Empty description="Belum ada data untuk periode ini" />
        </Card>
      ) : (
        <>
          <div
            className="no-print"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 10,
              marginBottom: 12,
            }}
          >
            <Segmented<ViewMode>
              value={view}
              onChange={(value) => setView(value)}
              options={[
                { value: 'card', label: 'Kartu Rapor' },
                { value: 'rekap', label: 'Rekapitulasi' },
              ]}
            />
            {view === 'card' && (
              <>
                <Space
                  size={10}
                  wrap
                  style={{
                    padding: '4px 10px',
                    border: `1px solid ${token.colorBorderSecondary}`,
                    borderRadius: token.borderRadiusLG,
                    background: token.colorBgContainer,
                  }}
                >
                  <Space size={6}>
                    <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                      Bahasa
                    </Typography.Text>
                    <Segmented<'id' | 'ar'>
                      size="small"
                      value={lang}
                      onChange={(value) => setLangOverride(value)}
                      options={[
                        { value: 'id', label: 'ID' },
                        { value: 'ar', label: 'AR' },
                      ]}
                      aria-label="Bahasa raport"
                    />
                  </Space>
                  <Space size={6}>
                    <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                      Kertas
                    </Typography.Text>
                    <Segmented<'a4' | 'f4'>
                      size="small"
                      value={pageSize}
                      onChange={(value) => setPageSize(value)}
                      options={[
                        { value: 'a4', label: 'A4' },
                        { value: 'f4', label: 'F4' },
                      ]}
                      aria-label="Ukuran kertas"
                    />
                  </Space>
                  <Space size={6}>
                    <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                      TTD
                    </Typography.Text>
                    <Segmented<'basah' | 'qrcode'>
                      size="small"
                      value={signMode}
                      onChange={(value) => setSignMode(value)}
                      options={[
                        { value: 'basah', label: 'Manual' },
                        { value: 'qrcode', label: 'QR' },
                      ]}
                      aria-label="Mode tanda tangan"
                    />
                  </Space>
                  <Button
                    size="small"
                    icon={<SettingOutlined />}
                    onClick={() => setLayoutOpen(true)}
                  >
                    Layout
                  </Button>
                </Space>
                <Space size={6} style={{ marginLeft: 'auto' }}>
                  <Tooltip title={focusMode ? 'Keluar layar penuh (Esc)' : 'Layar penuh'}>
                    <Button
                      size="small"
                      icon={focusMode ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
                      onClick={() => setFocusMode((value) => !value)}
                      aria-label={focusMode ? 'Keluar layar penuh' : 'Layar penuh'}
                    >
                      {focusMode ? 'Keluar' : 'Penuh'}
                    </Button>
                  </Tooltip>
                </Space>
              </>
            )}
            {view === 'rekap' && (
              <Space wrap size={8} style={{ marginLeft: 'auto' }}>
                <Input
                  allowClear
                  prefix={<SearchOutlined style={{ color: token.colorTextQuaternary }} />}
                  placeholder="Cari nama atau kode santri"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  style={{ width: 240, maxWidth: '100%' }}
                  aria-label="Cari santri"
                />
                <Segmented<StatusFilter>
                  value={statusFilter}
                  onChange={(value) => setStatusFilter(value)}
                  options={statusOptions}
                />
              </Space>
            )}
          </div>

          {view === 'card' ? (
            <div
              ref={focusMode ? undefined : panelsRef}
              style={
                focusMode
                  ? {
                      position: 'fixed',
                      inset: 0,
                      zIndex: 1300,
                      display: 'flex',
                      flexDirection: 'column',
                      // Scrim gelap: fokus ke kertas, halaman di belakang tidak mengganggu.
                      background: token.colorBgMask,
                      // Safe-area: mode ini menutup BottomNav, jadi tepi bawah iPhone
                      // (home indicator) harus ikut dihitung atau tombol terakhir
                      // tertutup area sistem.
                      padding: 12,
                      paddingTop: 'calc(12px + env(safe-area-inset-top))',
                      paddingBottom: 'calc(12px + env(safe-area-inset-bottom))',
                    }
                  : {
                      display: 'flex',
                      flexDirection: isMobile ? 'column' : 'row',
                      gap: 16,
                      alignItems: 'stretch',
                      minHeight: panelHeight,
                    }
              }
            >
              {!focusMode && (
                <div
                  className="no-print"
                  style={{
                    width: isMobile ? '100%' : 320,
                    flexShrink: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    border: `1px solid ${token.colorBorderSecondary}`,
                    borderRadius: token.borderRadiusLG,
                    background: token.colorBgContainer,
                    overflow: 'hidden',
                    maxHeight: isMobile ? 340 : panelHeight,
                    minHeight: isMobile ? 0 : panelHeight,
                  }}
                >
                <div
                  style={{
                    padding: '10px 12px',
                    borderBottom: `1px solid ${token.colorBorderSecondary}`,
                    background: token.colorFillQuaternary,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      marginBottom: 8,
                    }}
                  >
                    <Space size={6}>
                      <UserOutlined style={{ color: token.colorPrimary }} />
                      <Typography.Text strong style={{ fontSize: 13 }}>
                        Daftar Santri
                      </Typography.Text>
                    </Space>
                    <Tag style={{ marginInlineEnd: 0 }}>
                      {filteredStudents.length}/{students.length}
                    </Tag>
                  </div>
                  <Input
                    allowClear
                    size="small"
                    prefix={<SearchOutlined style={{ color: token.colorTextQuaternary }} />}
                    placeholder="Cari nama atau kode santri"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    aria-label="Cari santri"
                  />
                  <Segmented<StatusFilter>
                    block
                    size="small"
                    value={statusFilter}
                    onChange={(value) => setStatusFilter(value)}
                    options={statusOptions}
                    style={{ marginTop: 8 }}
                  />
                </div>

                <div
                  ref={listRef}
                  style={{
                    flex: 1,
                    minHeight: 0,
                    overflowY: 'auto',
                    padding: 8,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  {filteredStudents.length === 0 ? (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description="Santri tidak ditemukan"
                      style={{ margin: 'auto 0' }}
                    />
                  ) : (
                    filteredStudents.map((student) => {
                      const selected = selectedStudent?.id === student.id
                      const complete = completeById.get(student.id) ?? false
                      const originalIndex = (indexById.get(student.id) ?? 0) + 1
                      return (
                        <div
                          key={student.id}
                          data-student-id={student.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedId(student.id)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault()
                              setSelectedId(student.id)
                            }
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 9,
                            padding: '8px 10px',
                            borderRadius: token.borderRadius,
                            border: `1px solid ${
                              selected ? token.colorPrimaryBorder : token.colorBorderSecondary
                            }`,
                            background: selected ? token.colorPrimaryBg : token.colorBgContainer,
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          <div
                            aria-hidden
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: '50%',
                              display: 'grid',
                              placeItems: 'center',
                              flexShrink: 0,
                              fontSize: 11.5,
                              fontWeight: 700,
                              background: selected ? token.colorPrimary : token.colorFillQuaternary,
                              color: selected ? token.colorWhite : token.colorTextSecondary,
                            }}
                          >
                            {initialsOf(student.name)}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <Typography.Text
                              strong
                              ellipsis
                              style={{
                                display: 'block',
                                fontSize: 13,
                                lineHeight: 1.35,
                                color: selected ? token.colorPrimary : token.colorText,
                              }}
                            >
                              {student.name}
                            </Typography.Text>
                            <Typography.Text
                              type="secondary"
                              ellipsis
                              style={{ display: 'block', fontSize: 11.5, lineHeight: 1.35 }}
                            >
                              #{originalIndex} · {student.registration_code}
                            </Typography.Text>
                          </div>
                          <Tag
                            color={complete ? 'success' : 'warning'}
                            style={{ marginInlineEnd: 0, fontSize: 11 }}
                          >
                            {complete ? 'Lengkap' : 'Belum'}
                          </Tag>
                          <Tooltip title="Cetak kartu ini">
                            <Button
                              type="text"
                              size="small"
                              icon={<PrinterOutlined />}
                              aria-label={`Cetak raport ${student.name}`}
                              onClick={(event) => {
                                event.stopPropagation()
                                setSelectedId(student.id)
                                setPrintTarget(student.id)
                              }}
                            />
                          </Tooltip>
                          {selected && (
                            <CheckOutlined
                              aria-hidden
                              style={{ color: token.colorPrimary, fontSize: 12 }}
                            />
                          )}
                        </div>
                      )
                    })
                  )}
                </div>

                <div
                  style={{
                    padding: '8px 12px',
                    borderTop: `1px solid ${token.colorBorderSecondary}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    fontSize: 11.5,
                    color: token.colorTextSecondary,
                  }}
                >
                  <span>
                    {completedCount}/{students.length} lengkap · {incompleteCount} belum
                  </span>
                  <span>↑ ↓ navigasi</span>
                </div>
              </div>
              )}

              <div
                ref={previewRef}
                className="no-print"
                style={{
                  flex: 1,
                  minWidth: 0,
                  minHeight: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 12,
                  padding: focusMode ? 0 : 16,
                  border: focusMode ? 'none' : `1px solid ${token.colorBorderSecondary}`,
                  borderRadius: focusMode ? 0 : token.borderRadiusLG,
                  background: focusMode ? 'transparent' : token.colorFillQuaternary,
                  overflow: 'auto',
                  ...(focusMode
                    ? { width: '100%', maxHeight: 'none' }
                    : {
                        maxHeight: isMobile ? 'none' : panelHeight,
                        minHeight: isMobile ? 420 : panelHeight,
                      }),
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '3px 5px',
                    background: token.colorBgContainer,
                    border: `1px solid ${token.colorBorderSecondary}`,
                    borderRadius: token.borderRadius,
                    boxShadow: focusMode ? token.boxShadowSecondary : undefined,
                    flexShrink: 0,
                    position: focusMode ? 'sticky' : undefined,
                    top: focusMode ? 0 : undefined,
                    zIndex: focusMode ? 2 : undefined,
                  }}
                >
                  <Tooltip title="Perkecil">
                    <Button
                      type="text"
                      size="small"
                      icon={<ZoomOutOutlined />}
                      onClick={() => setZoom(zoom - 0.05)}
                      aria-label="Perkecil zoom"
                    />
                  </Tooltip>
                  <Typography.Text
                    style={{
                      minWidth: 44,
                      textAlign: 'center',
                      fontSize: 12,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {Math.round(zoom * 100)}%
                  </Typography.Text>
                  <Tooltip title="Perbesar">
                    <Button
                      type="text"
                      size="small"
                      icon={<ZoomInOutlined />}
                      onClick={() => setZoom(zoom + 0.05)}
                      aria-label="Perbesar zoom"
                    />
                  </Tooltip>
                  <Button
                    size="small"
                    type={zoomMode === 'fit' ? 'primary' : 'default'}
                    icon={<CompressOutlined />}
                    onClick={() => setZoomMode('fit')}
                  >
                    Fit
                  </Button>
                  <Segmented
                    size="small"
                    value={
                      zoomMode === 'custom' && [50, 65, 80, 100].includes(Math.round(zoom * 100))
                        ? `${Math.round(zoom * 100)}%`
                        : undefined
                    }
                    options={['50%', '65%', '80%', '100%']}
                    onChange={(value) => setZoom(Number(String(value).replace('%', '')) / 100)}
                  />
                  {focusMode && (
                    <Button
                      size="small"
                      icon={<FullscreenExitOutlined />}
                      onClick={() => setFocusMode(false)}
                    >
                      Keluar
                    </Button>
                  )}
                </div>

                {selectedStudent ? (
                  // Pratinjau 1 santri. Tinggi tidak dipatok: rapor dengan banyak
                  // baris juz mengalir melewati batas halaman, dan garis putus
                  // menandai di mana kertas akan terpotong saat dicetak.
                  //
                  // `transform: scale()` TIDAK mengubah tinggi layout, jadi wadah
                  // ini harus diberi tinggi hasil ukur kartu x zoom. Tanpa itu
                  // wadah setinggi kartu belum diskalakan dan menyisakan ruang
                  // kosong di bawah kertas.
                  <div
                    style={{
                      width: PAGE_WIDTH * zoom,
                      height: cardHeight ? cardHeight * zoom : undefined,
                      position: 'relative',
                      flexShrink: 0,
                      boxShadow: '0 6px 24px rgba(15, 23, 42, 0.12)',
                      borderRadius: 2,
                    }}
                  >
                    <div
                      ref={cardInnerRef}
                      style={{
                        transform: `scale(${zoom})`,
                        transformOrigin: 'top left',
                        width: PAGE_WIDTH,
                      }}
                    >
                      <PrintCard {...cardProps(selectedStudent)} />
                    </div>
                    <PageMarkers
                      pageHeight={PAGE_HEIGHT}
                      zoom={zoom}
                      pages={Math.min(MAX_PREVIEW_PAGES, pageCountOf(cardHeight, PAGE_HEIGHT))}
                    />
                  </div>
                ) : (
                  <Empty description="Pilih santri di daftar untuk melihat preview" />
                )}
              </div>
            </div>
          ) : (
            <Card className="no-print" title="Rekapitulasi Nilai" size="small">
              <Table<ReportCardStudent>
                rowKey="id"
                size="small"
                columns={rekapColumns}
                dataSource={filteredStudents}
                pagination={false}
                scroll={{ x: true }}
                locale={{
                  emptyText: (
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Tidak ada santri yang cocok" />
                  ),
                }}
              />
            </Card>
          )}
        </>
      )}

      {printTarget && printStudents.length > 0 && (
        <div
          ref={printRef}
          className="report-card-print-root report-card-print-root--hidden"
          aria-hidden
        >
          {printStudents.map((student) => (
            <PrintCard key={student.id} {...cardProps(student)} />
          ))}
        </div>
      )}

      <LayoutSettings
        open={layoutOpen}
        onClose={() => setLayoutOpen(false)}
        value={layoutConfig}
        onChange={(next) => {
          setLayoutConfig(next)
          saveLayoutConfig(next)
        }}
      />

      <ExportModal<ReportCardStudent>
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Ekspor Rekap Nilai"
        subtitle={`${REPORT_CARD_TYPE_LABEL[type]} · ${period}`}
        filename={`Rapor-${classNameLabel}`}
        sheetName="Rekap Nilai"
        columns={exportColumns}
        scopes={[
          {
            key: 'periode',
            label: 'Kelas ini (periode terpilih)',
            count: students.length,
            getRows: async () => students,
          },
        ]}
        auditTable={isMonthly ? 'student_monthly_reports' : 'student_semester_reports'}
        auditSource="OPERATIONAL"
      />
    </div>
  )
}
