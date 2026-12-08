import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Dropdown,
  Empty,
  Grid,
  Input,
  Progress,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  theme,
  type TableColumnsType,
} from 'antd'
import {
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  LockOutlined,
  MoreOutlined,
  PrinterOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { usePermissions } from '../../shared/hooks/useProfile'
import { useAcademicYearsBrief } from '../classes/hooks'
import { isComplete, MONTH_NAMES, REPORT_CARD_TYPE_LABEL } from './constants'
import { matchesYearFilter, resolveArchiveClassId, resolveArchiveYearId } from './archiveGroups'
import { ReportArchiveListMobile } from './components/ReportArchiveListMobile'
import {
  useAllMonthlyRows,
  useAllSemesterRows,
  useAllStudentClasses,
  useReportCardClasses,
  useResetMonthlyPeriod,
  useResetSemesterPeriod,
} from './hooks'
import type { ReportCardType, SemesterType } from './types'

type TabKey = 'monthly' | 'semester'
type StatusFilter = 'all' | 'final' | 'draft'

interface ArchiveBucket {
  key: string
  classId: string
  className: string
  academicYearId: string | null
  periodText: string
  taLabel: string
  sortKey: string
  musyrif: string | null
  filled: number
  complete: number
  total: number
  final: boolean
  navigateParams: string
  monthlyReset?: { studentIds: string[]; month: number; year: number }
  semesterReset?: {
    studentIds: string[]
    reportType: SemesterType
    semester: 1 | 2
    academicYearId: string
  }
}

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'final', label: 'Final' },
  { value: 'draft', label: 'Draft' },
]

export function ArchivePage() {
  const navigate = useNavigate()
  const { modal } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canDelete } = usePermissions()
  const [tab, setTab] = useState<TabKey>('monthly')
  const [semesterType, setSemesterType] = useState<SemesterType>('general')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [yearFilter, setYearFilter] = useState<string | undefined>()

  const classesQuery = useReportCardClasses()
  const studentClassesQuery = useAllStudentClasses()
  const resetMonthly = useResetMonthlyPeriod()
  const resetSemester = useResetSemesterPeriod()
  const yearsQuery = useAcademicYearsBrief()
  const yearNameById = useMemo(
    () => new Map((yearsQuery.data ?? []).map((y) => [y.id, y.name])),
    [yearsQuery.data],
  )
  // Nama tahun ajaran ke id, untuk menebak tahun dari bulan ketika baris lama belum punya academic_year_id.
  const yearIdByName = useMemo(
    () => new Map((yearsQuery.data ?? []).map((y) => [y.name, y.id])),
    [yearsQuery.data],
  )
  const activeYearId = useMemo(
    () => (yearsQuery.data ?? []).find((y) => y.is_active)?.id,
    [yearsQuery.data],
  )
  const effectiveYearFilter = yearFilter ?? activeYearId

  const monthlyQuery = useAllMonthlyRows(effectiveYearFilter)
  const semesterQuery = useAllSemesterRows(semesterType, effectiveYearFilter)

  const classById = useMemo(
    () => new Map((classesQuery.data ?? []).map((c) => [c.id, c])),
    [classesQuery.data],
  )
  const studentClassMap = useMemo(
    () => new Map((studentClassesQuery.data ?? []).map((s) => [s.id, s.class_id])),
    [studentClassesQuery.data],
  )
  const classTotal = useMemo(() => {
    const counts = new Map<string, number>()
    for (const s of studentClassesQuery.data ?? []) {
      if (!s.class_id) continue
      counts.set(s.class_id, (counts.get(s.class_id) ?? 0) + 1)
    }
    return counts
  }, [studentClassesQuery.data])

  const monthlyBuckets = useMemo<ArchiveBucket[]>(() => {
    const monthlyRows = monthlyQuery.data ?? []
    const map = new Map<string, { rows: typeof monthlyRows; classId: string; year: number; month: number }>()
    for (const row of monthlyRows) {
      const classId = resolveArchiveClassId(row, studentClassMap)
      if (!classId) continue
      const key = `${classId}__${row.year}__${row.month}`
      const bucket = map.get(key) ?? { rows: [] as typeof monthlyRows, classId, year: row.year, month: row.month }
      bucket.rows.push(row)
      map.set(key, bucket)
    }
    return [...map.entries()]
      .map(([key, b]) => {
        const complete = b.rows.filter((r) =>
          [r.character_score, r.worship_score, r.cleanliness_score, r.quran_score, r.language_score].every(
            (v) => typeof v === 'number',
          ),
        ).length
        const sp = new URLSearchParams({ type: 'monthly', month: String(b.month), year: String(b.year) })
        const ayId = resolveArchiveYearId(b.rows[0], yearIdByName)
        const taName = ayId ? yearNameById.get(ayId) : undefined
        return {
          key,
          classId: b.classId,
          className: classById.get(b.classId)?.name ?? 'Tanpa kelas',
          academicYearId: ayId,
          periodText: `${MONTH_NAMES[b.month - 1]} ${b.year}`,
          taLabel: taName ? `TA ${taName}` : 'TA tidak diketahui',
          sortKey: `${b.year}-${String(b.month).padStart(2, '0')}`,
          musyrif: b.rows.find((r) => r.musyrif_name)?.musyrif_name ?? null,
          filled: b.rows.length,
          complete,
          total: classTotal.get(b.classId) ?? 0,
          final: b.rows.length > 0 && b.rows.every((r) => r.finalized_at),
          navigateParams: sp.toString(),
          monthlyReset: { studentIds: b.rows.map((r) => r.student_id), month: b.month, year: b.year },
        }
      })
      .filter((b) => matchesYearFilter(b.academicYearId, effectiveYearFilter))
      .sort((a, b) => b.sortKey.localeCompare(a.sortKey) || a.className.localeCompare(b.className))
  }, [monthlyQuery.data, studentClassMap, classById, classTotal, yearIdByName, yearNameById, effectiveYearFilter])

  const semesterBuckets = useMemo<ArchiveBucket[]>(() => {
    const semesterRows = semesterQuery.data ?? []
    const map = new Map<
      string,
      { rows: typeof semesterRows; classId: string; semester: 1 | 2; taId: string }
    >()
    for (const row of semesterRows) {
      const classId = resolveArchiveClassId(row, studentClassMap)
      if (!classId) continue
      const key = `${classId}__${row.semester}__${row.academic_year_id}`
      const bucket =
        map.get(key) ??
        { rows: [] as typeof semesterRows, classId, semester: row.semester, taId: row.academic_year_id }
      bucket.rows.push(row)
      map.set(key, bucket)
    }
    return [...map.entries()]
      .map(([key, b]) => {
        const classRow = classById.get(b.classId)
        const grade = classRow?.grade ?? null
        const complete = b.rows.filter((r) =>
          isComplete(semesterType, r.scores ?? {}, grade, classRow?.name, undefined, r.extras),
        ).length
        const sp = new URLSearchParams({ type: semesterType, semester: String(b.semester), ay: b.taId })
        const taName = yearNameById.get(b.taId)
        return {
          key,
          classId: b.classId,
          className: classRow?.name ?? 'Tanpa kelas',
          academicYearId: b.taId,
          periodText: `Semester ${b.semester}`,
          taLabel: taName ? `TA ${taName}` : 'TA tidak diketahui',
          sortKey: `${taName ?? b.taId}-${b.semester}`,
          musyrif: b.rows.find((r) => r.musyrif_name)?.musyrif_name ?? null,
          filled: b.rows.length,
          complete,
          total: classTotal.get(b.classId) ?? 0,
          final: b.rows.length > 0 && b.rows.every((r) => r.finalized_at),
          navigateParams: sp.toString(),
          semesterReset: {
            studentIds: b.rows.map((r) => r.student_id),
            reportType: semesterType,
            semester: b.semester,
            academicYearId: b.taId,
          },
        }
      })
      .filter((b) => matchesYearFilter(b.academicYearId, effectiveYearFilter))
      .sort((a, b) => b.sortKey.localeCompare(a.sortKey) || a.className.localeCompare(b.className))
  }, [semesterQuery.data, studentClassMap, classById, classTotal, semesterType, yearNameById, effectiveYearFilter])

  const visibleMonthly = useMemo(
    () => filterBuckets(monthlyBuckets, search, statusFilter),
    [monthlyBuckets, search, statusFilter],
  )
  const visibleSemester = useMemo(
    () => filterBuckets(semesterBuckets, search, statusFilter),
    [semesterBuckets, search, statusFilter],
  )

  const isMonthly = tab === 'monthly'
  const visibleBuckets = isMonthly ? visibleMonthly : visibleSemester
  const relevantQuery = isMonthly ? monthlyQuery : semesterQuery
  const hasError =
    classesQuery.isError || studentClassesQuery.isError || yearsQuery.isError || relevantQuery.isError
  const loading =
    Boolean(effectiveYearFilter) &&
    (classesQuery.isPending || studentClassesQuery.isPending || relevantQuery.isPending)

  const retry = () => {
    void classesQuery.refetch()
    void studentClassesQuery.refetch()
    void yearsQuery.refetch()
    void relevantQuery.refetch()
  }

  const resetFilters = () => {
    setSearch('')
    setStatusFilter('all')
  }

  // Aksi hapus lewat konfirmasi modal, bukan Popconfirm yang selalu tampil
  // sebagai tombol merah di setiap baris.
  const confirmDelete = (row: ArchiveBucket) => {
    modal.confirm({
      title: 'Hapus seluruh arsip periode ini?',
      content: `${row.filled} baris raport akan dihapus permanen.`,
      okText: 'Hapus',
      okButtonProps: { danger: true },
      cancelText: 'Batal',
      onOk: () => {
        if (row.monthlyReset) resetMonthly.mutate(row.monthlyReset)
        else if (row.semesterReset) resetSemester.mutate(row.semesterReset)
      },
    })
  }

  const columns: TableColumnsType<ArchiveBucket> = [
    {
      title: 'Kelas',
      dataIndex: 'className',
      key: 'className',
      render: (value: string) => <Typography.Text strong>{value}</Typography.Text>,
    },
    {
      title: 'Periode',
      key: 'period',
      render: (_, row) => (
        <div>
          <div style={{ fontWeight: 500 }}>{row.periodText}</div>
          <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{row.taLabel}</div>
        </div>
      ),
    },
    {
      title: 'Musyrif / Wali',
      key: 'musyrif',
      responsive: ['md'],
      render: (_, row) =>
        row.musyrif ?? <span style={{ color: token.colorTextTertiary }}>Belum diatur</span>,
    },
    {
      title: 'Kelengkapan',
      key: 'pct',
      width: 220,
      render: (_, row) => {
        const pct = row.total > 0 ? Math.round((row.complete / row.total) * 100) : 0
        return (
          <Space size={10}>
            <Progress
              percent={pct}
              size="small"
              showInfo={false}
              strokeColor={row.complete >= row.total && row.total > 0 ? token.colorSuccess : token.colorPrimary}
              style={{ width: 96, marginBottom: 0 }}
            />
            <Typography.Text style={{ fontSize: 12.5, fontVariantNumeric: 'tabular-nums' }}>
              {row.complete}/{row.total}
            </Typography.Text>
          </Space>
        )
      },
    },
    {
      title: 'Status',
      key: 'status',
      width: 110,
      render: (_, row) =>
        row.final ? (
          <Tag color="success" icon={<LockOutlined />} style={{ borderRadius: token.borderRadius }}>
            Final
          </Tag>
        ) : (
          <Tag icon={<EditOutlined />} style={{ borderRadius: token.borderRadius }}>
            Draft
          </Tag>
        ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 160,
      align: 'right',
      render: (_, row) => (
        <Space size={2} align="center">
          <Button
            type="link"
            icon={row.final ? <EyeOutlined /> : <EditOutlined />}
            style={{ paddingInline: 6, fontWeight: 600, minHeight: 44 }}
            onClick={() => navigate(`/report-cards/input/${row.classId}?${row.navigateParams}`)}
          >
            {row.final ? 'Buka' : 'Lanjutkan'}
          </Button>
          <Dropdown
            trigger={['click']}
            placement="bottomRight"
            menu={{
              items: [
                { key: 'print', icon: <PrinterOutlined />, label: 'Cetak ulang' },
                ...(canDelete
                  ? [{ key: 'delete', icon: <DeleteOutlined />, label: 'Hapus arsip', danger: true }]
                  : []),
              ],
              onClick: ({ key }) => {
                if (key === 'print') {
                  navigate(`/report-cards/preview/${row.classId}?${row.navigateParams}`)
                }
                if (key === 'delete') confirmDelete(row)
              },
            }}
          >
            <Button
              type="text"
              aria-label={`Aksi lain untuk ${row.className} ${row.periodText}`}
              icon={<MoreOutlined />}
              style={{ width: 44, height: 44 }}
            />
          </Dropdown>
        </Space>
      ),
    },
  ]

  const emptyDescription = !effectiveYearFilter
    ? 'Pilih tahun ajaran untuk melihat arsip.'
    : search.trim() || statusFilter !== 'all'
      ? 'Tidak ada arsip yang cocok dengan filter.'
      : 'Belum ada arsip untuk tahun ajaran ini.'

  return (
    <Card styles={{ body: { padding: '16px 18px 8px' } }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 12,
          marginBottom: 12,
        }}
      >
        <div role="tablist" aria-label="Jenis arsip rapor" style={{ display: 'flex', gap: 2 }}>
          {[
            { key: 'monthly' as const, label: 'Bulanan', count: monthlyBuckets.length },
            { key: 'semester' as const, label: 'Semester', count: semesterBuckets.length },
          ].map((item) => {
            const active = tab === item.key
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.key)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  minHeight: 44,
                  padding: '8px 12px',
                  background: 'transparent',
                  border: 'none',
                  borderBottom: `2px solid ${active ? token.colorPrimary : 'transparent'}`,
                  color: active ? token.colorPrimary : token.colorTextSecondary,
                  fontWeight: active ? 600 : 500,
                  fontSize: 14,
                  cursor: 'pointer',
                }}
              >
                {item.label}
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 600,
                    padding: '1px 7px',
                    borderRadius: 999,
                    fontVariantNumeric: 'tabular-nums',
                    background: active ? token.colorPrimaryBg : token.colorFillQuaternary,
                    color: active ? token.colorPrimary : token.colorTextSecondary,
                  }}
                >
                  {item.count}
                </span>
              </button>
            )
          })}
        </div>

        <div
          style={{
            marginLeft: 'auto',
            flex: '1 1 460px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'flex-end',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Input
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kelas atau musyrif..."
            prefix={<SearchOutlined />}
            aria-label="Cari kelas atau musyrif"
            style={{ width: 240 }}
          />
          <Select
            style={{ minWidth: 190 }}
            placeholder="Pilih tahun ajaran"
            value={effectiveYearFilter}
            onChange={(v) => setYearFilter(v)}
            aria-label="Filter tahun ajaran"
            options={(yearsQuery.data ?? []).map((y) => ({
              value: y.id,
              label: y.is_active ? `${y.name} (Aktif)` : y.name,
            }))}
          />
          {!isMonthly && (
            <Select
              style={{ minWidth: 170 }}
              value={semesterType}
              onChange={(v) => setSemesterType(v as SemesterType)}
              aria-label="Jenis rapor semester"
              options={(Object.entries(REPORT_CARD_TYPE_LABEL) as [ReportCardType, string][])
                .filter(([k]) => k !== 'monthly')
                .map(([value, label]) => ({ value, label }))}
            />
          )}
          <Segmented<StatusFilter>
            value={statusFilter}
            onChange={setStatusFilter}
            options={STATUS_OPTIONS}
            aria-label="Filter status arsip"
          />
        </div>
      </div>

      {hasError && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 12 }}
          message="Gagal memuat arsip rapor."
          description="Periksa koneksi lalu coba lagi."
          action={
            <Button size="small" icon={<ReloadOutlined />} onClick={retry}>
              Coba lagi
            </Button>
          }
        />
      )}

      {isMobile ? (
        <ReportArchiveListMobile
          rows={visibleBuckets.map((b) => ({
            key: b.key,
            className: b.className,
            periodText: b.periodText,
            taLabel: b.taLabel,
            musyrif: b.musyrif,
            complete: b.complete,
            total: b.total,
            final: b.final,
          }))}
          loading={loading}
          emptyText={emptyDescription}
          canDelete={canDelete}
          onOpen={(key) => {
            const bucket = visibleBuckets.find((b) => b.key === key)
            if (bucket) navigate(`/report-cards/input/${bucket.classId}?${bucket.navigateParams}`)
          }}
          onPrint={(key) => {
            const bucket = visibleBuckets.find((b) => b.key === key)
            if (bucket) navigate(`/report-cards/preview/${bucket.classId}?${bucket.navigateParams}`)
          }}
          onDelete={(key) => {
            const bucket = visibleBuckets.find((b) => b.key === key)
            if (bucket) confirmDelete(bucket)
          }}
        />
      ) : (
      <Table<ArchiveBucket>
        rowKey="key"
        columns={columns}
        dataSource={visibleBuckets}
        loading={loading}
        rowClassName={(_, index) => (index % 2 === 1 ? 'archive-row-alt' : '')}
        scroll={{ x: 'max-content' }}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={hasError ? 'Arsip tidak dapat dimuat.' : emptyDescription}
            >
              {(search.trim() || statusFilter !== 'all') && (
                <Button onClick={resetFilters}>Bersihkan filter</Button>
              )}
            </Empty>
          ),
        }}
        pagination={{ pageSize: 10, showSizeChanger: false }}
      />
      )}
    </Card>
  )
}

function filterBuckets(
  buckets: ArchiveBucket[],
  search: string,
  status: StatusFilter,
): ArchiveBucket[] {
  const query = search.trim().toLowerCase()
  return buckets.filter((bucket) => {
    if (status === 'final' && !bucket.final) return false
    if (status === 'draft' && bucket.final) return false
    if (!query) return true
    return `${bucket.className} ${bucket.musyrif ?? ''}`.toLowerCase().includes(query)
  })
}
