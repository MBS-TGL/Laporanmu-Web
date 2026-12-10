import { useCallback, useMemo, useRef, useState } from 'react'
import {
  App,
  Button,
  Card,
  Empty,
  Grid,
  Input,
  Pagination,
  Segmented,
  Select,
  Skeleton,
  Space,
  Table,
  Tag,
  Tooltip,
  theme,
  type InputRef,
  type TableColumnsType,
} from 'antd'
import {
  BookOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
  TeamOutlined,
  UndoOutlined,
} from '@ant-design/icons'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { StatChip } from '../../../shared/components/StatChip'
import { StudentName } from '../../../shared/components/StudentName'
import { YearSelect } from '../../../shared/components/YearSelect'
import { useActiveYear } from '../../../shared/hooks/useActiveYear'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useScopedHalaqah } from '../useHalaqahScope'
import {
  useAssessmentRoster,
  useAssessments,
  useFinalizeAssessment,
  useSaveAssessment,
} from '../hooks'
import { AssessmentDrawer } from '../components/AssessmentDrawer'
import { assessmentCompleteness, completenessPercent } from '../assessmentPredicate'
import type { AssessmentStatus, HalaqahAssessment, HalaqahAssessmentDraft } from '../types'

type StatusFilter = 'all' | AssessmentStatus

const STATUS_LABEL: Record<AssessmentStatus, string> = {
  empty: 'Belum',
  draft: 'Proses',
  done: 'Selesai',
}

const STATUS_COLOR: Record<AssessmentStatus, string> = {
  empty: 'default',
  draft: 'gold',
  done: 'green',
}

interface RowModel {
  studentId: string
  name: string
  registrationCode: string
  className: string | null
  groupName: string | null
  groupId: string | null
  assessment: HalaqahAssessment | null
  status: AssessmentStatus
  percent: number
}

/**
 * Tab Penilaian: daftar santri halaqah untuk satu semester, dengan progres
 * kelengkapan per santri. Input rinci ada di drawer supaya daftar tetap bisa
 * dipindai cepat.
 */
export function AssessmentTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite } = usePermissions()
  const scope = useScopedHalaqah()
  const scopedGroups = scope.groups ?? []

  const { year, years, setYear, isLocked } = useActiveYear()
  const [semester, setSemester] = useState<1 | 2>(1)
  const [status, setStatus] = useState<StatusFilter>('all')
  const [search, setSearch] = useState('')
  const [scopeGroupId, setScopeGroupId] = useState<string | undefined>(undefined)
  const [page, setPage] = useState(1)
  const [openStudentId, setOpenStudentId] = useState<string | null>(null)
  const searchRef = useRef<InputRef>(null)

  const debouncedSearch = useDebounce(search, 350)
  const pageSize = 20

  const activeGroupId =
    scopedGroups.length > 1 ? (scopeGroupId ?? scopedGroups[0]?.id) : scopedGroups[0]?.id
  const groupIds = useMemo(() => {
    if (scope.scoped) return activeGroupId ? [activeGroupId] : []
    return undefined
  }, [scope.scoped, activeGroupId])

  const rosterQuery = useAssessmentRoster(groupIds)
  const studentIds = useMemo(() => (rosterQuery.data ?? []).map((s) => s.id), [rosterQuery.data])

  // Tanpa tahun ajaran, penilaian lintas tahun akan tercampur; jangan query.
  const assessmentsQuery = useAssessments(
    {
      academicYearId: year?.id ?? '',
      semester,
      groupId: scope.scoped ? activeGroupId : undefined,
      studentIds,
    },
    { enabled: Boolean(year?.id) },
  )
  const saveMutation = useSaveAssessment()
  const finalizeMutation = useFinalizeAssessment()

  const assessmentByStudent = useMemo(() => {
    const map = new Map<string, HalaqahAssessment>()
    for (const row of assessmentsQuery.data ?? []) map.set(row.student_id, row)
    return map
  }, [assessmentsQuery.data])

  const rows = useMemo<RowModel[]>(() => {
    const list: RowModel[] = []
    for (const student of rosterQuery.data ?? []) {
      const assessment = assessmentByStudent.get(student.id) ?? null
      const checks = assessmentCompleteness({
        items: assessment?.items ?? [],
        tafhizh_comment: assessment?.tafhizh_comment,
        tajwid_comment: assessment?.tajwid_comment,
      })
      const percent = completenessPercent(checks)
      const status: AssessmentStatus = !assessment ? 'empty' : assessment.finalized_at ? 'done' : 'draft'
      list.push({
        studentId: student.id,
        name: student.name,
        registrationCode: student.registration_code,
        className: student.class_name,
        groupName: student.group_name,
        groupId: student.group_id,
        assessment,
        status,
        percent,
      })
    }
    return list
  }, [rosterQuery.data, assessmentByStudent])

  const filtered = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase()
    return rows.filter((row) => {
      if (status !== 'all' && row.status !== status) return false
      if (!query) return true
      return (
        row.name.toLowerCase().includes(query) ||
        row.registrationCode.toLowerCase().includes(query)
      )
    })
  }, [rows, status, debouncedSearch])

  const summary = useMemo(() => {
    const done = rows.filter((row) => row.status === 'done').length
    const draft = rows.filter((row) => row.status === 'draft').length
    return { total: rows.length, done, draft, empty: rows.length - done - draft }
  }, [rows])

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize)
  const openIndex = paged.findIndex((row) => row.studentId === openStudentId)
  const openRow = openIndex >= 0 ? paged[openIndex] : null
  const openRoster = rosterQuery.data?.find((s) => s.id === openStudentId) ?? null

  const openGroup = scopedGroups.find((group) => group.id === (openRow?.groupId ?? activeGroupId))
  const openTeacherId = openRow?.assessment?.employee_id ?? openGroup?.musyrif_id ?? scope.myTeacherId
  const openTeacherName =
    openRow?.assessment?.teacher?.name ?? openGroup?.employees?.name ?? null

  const hasFilter = Boolean(debouncedSearch || status !== 'all')

  const resetFilters = useCallback(() => {
    setSearch('')
    setStatus('all')
    setPage(1)
  }, [])

  const handleNavigate = (direction: -1 | 1) => {
    if (openIndex < 0) return
    const next = paged[openIndex + direction]
    if (next) setOpenStudentId(next.studentId)
  }

  const handleSave = (draft: HalaqahAssessmentDraft) => {
    saveMutation.mutate(draft, {
      onSuccess: () => message.success('Penilaian tersimpan'),
      onError: (error) =>
        message.error(error instanceof Error ? error.message : 'Gagal menyimpan penilaian'),
    })
  }

  const handleFinalize = (finalize: boolean) => {
    if (!openRow?.assessment?.id) {
      message.warning('Simpan penilaian dulu sebelum difinalkan')
      return
    }
    finalizeMutation.mutate(
      { id: openRow.assessment.id, finalize },
      {
        onSuccess: () =>
          message.success(finalize ? 'Penilaian ditandai selesai' : 'Penilaian dibuka kembali'),
        onError: (error) =>
          message.error(error instanceof Error ? error.message : 'Gagal mengubah status'),
      },
    )
  }

  // Aksi halaman di kanan PageHeader, bukan baris sendiri di dalam tab.
  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang">
        <Button
          icon={<ReloadOutlined spin={rosterQuery.isFetching || assessmentsQuery.isFetching} />}
          onClick={() => {
            void rosterQuery.refetch()
            void assessmentsQuery.refetch()
          }}
        />
      </Tooltip>
    </Space>,
  )

  const columns: TableColumnsType<RowModel> = [
    {
      title: 'Santri',
      key: 'student',
      render: (_, row) => (
        <div>
          <StudentName name={row.name} />
          <div style={{ fontSize: 12, color: token.colorTextTertiary }}>{row.registrationCode}</div>
        </div>
      ),
    },
    {
      title: 'Kelas',
      key: 'class',
      width: 110,
      render: (_, row) => row.className ?? '–',
    },
    {
      title: 'Kelompok',
      key: 'group',
      width: 160,
      render: (_, row) => row.groupName ?? '–',
      responsive: ['lg'],
    },
    {
      title: 'Surat',
      key: 'items',
      width: 90,
      render: (_, row) => {
        const count = row.assessment?.items?.length ?? 0
        return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{count}</span>
      },
    },
    {
      title: 'Progres',
      key: 'progress',
      width: 150,
      render: (_, row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              flex: 1,
              height: 6,
              borderRadius: 3,
              background: token.colorFillSecondary,
              minWidth: 50,
            }}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={row.percent}
            aria-label={`Kelengkapan ${row.name}`}
          >
            <div
              style={{
                width: `${row.percent}%`,
                height: '100%',
                borderRadius: 3,
                background: row.percent >= 100 ? token.colorSuccess : token.colorPrimary,
              }}
            />
          </div>
          <span style={{ fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>{row.percent}%</span>
        </div>
      ),
    },
    {
      title: 'Status',
      key: 'status',
      width: 100,
      render: (_, row) => <Tag color={STATUS_COLOR[row.status]}>{STATUS_LABEL[row.status]}</Tag>,
    },
    {
      title: '',
      key: 'action',
      width: 100,
      align: 'right',
      render: (_, row) => (
        <Button type="link" onClick={() => setOpenStudentId(row.studentId)}>
          {canWrite ? (row.status === 'empty' ? 'Nilai' : 'Buka') : 'Lihat'}
        </Button>
      ),
    },
  ]

  const emptyText = hasFilter
    ? 'Tidak ada santri yang cocok dengan filter'
    : scope.scoped
      ? 'Kelompokmu belum punya anggota santri'
      : 'Belum ada anggota halaqah untuk dinilai'

  return (
    <div>
      {tabActions}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <StatChip
          icon={<TeamOutlined />}
          label="Santri"
          value={summary.total}
          color="indigo"
          loading={rosterQuery.isPending}
          active={status === 'all'}
          onClick={resetFilters}
        />
        <StatChip
          icon={<CheckCircleOutlined />}
          label="Selesai"
          value={summary.done}
          color="emerald"
          loading={rosterQuery.isPending}
          active={status === 'done'}
          onClick={() => {
            setStatus(status === 'done' ? 'all' : 'done')
            setPage(1)
          }}
        />
        <StatChip
          icon={<ClockCircleOutlined />}
          label="Dalam proses"
          value={summary.draft}
          color="amber"
          loading={rosterQuery.isPending}
          active={status === 'draft'}
          onClick={() => {
            setStatus(status === 'draft' ? 'all' : 'draft')
            setPage(1)
          }}
        />
        <StatChip
          icon={<BookOutlined />}
          label="Belum mulai"
          value={summary.empty}
          color="slate"
          loading={rosterQuery.isPending}
          active={status === 'empty'}
          onClick={() => {
            setStatus(status === 'empty' ? 'all' : 'empty')
            setPage(1)
          }}
        />
      </div>

      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Segmented
            value={semester}
            onChange={(value) => {
              setSemester(value as 1 | 2)
              setPage(1)
            }}
            options={[
              { value: 1, label: 'Semester 1' },
              { value: 2, label: 'Semester 2' },
            ]}
            aria-label="Pilih semester"
          />
          <YearSelect
            years={years}
            value={year?.id}
            onChange={(id) => {
              setYear(id)
              setPage(1)
            }}
          />
          {scope.scoped && scopedGroups.length > 1 && (
            <Select
              placeholder="Kelompokku"
              style={{ minWidth: 170 }}
              value={activeGroupId}
              onChange={(value) => {
                setScopeGroupId(value)
                setPage(1)
              }}
              options={scopedGroups.map((group) => ({ value: group.id, label: group.name }))}
            />
          )}
          <Input
            ref={searchRef}
            placeholder="Cari nama atau kode santri"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
            style={{ flex: '1 1 220px', minWidth: 200 }}
          />
          {hasFilter && (
            <Button icon={<UndoOutlined />} onClick={resetFilters}>
              Reset
            </Button>
          )}
        </div>
      </Card>

      {isLocked && (
        <Card style={{ marginBottom: 16 }}>
          <ApiMessage
            text="Tahun ajaran ini terkunci. Penilaian hanya bisa dibaca."
            token={token}
          />
        </Card>
      )}

      <Card>
        {rosterQuery.isPending || assessmentsQuery.isPending ? (
          <Skeleton active paragraph={{ rows: 6 }} />
        ) : rosterQuery.isError || assessmentsQuery.isError ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Gagal memuat data penilaian"
          >
            <Button
              onClick={() => {
                void rosterQuery.refetch()
                void assessmentsQuery.refetch()
              }}
            >
              Coba lagi
            </Button>
          </Empty>
        ) : filtered.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />
        ) : isMobile ? (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {paged.map((row) => (
                <Card key={row.studentId} size="small" styles={{ body: { padding: 12 } }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <StudentName name={row.name} />
                      <div style={{ fontSize: 12, color: token.colorTextTertiary }}>
                        {[row.className, row.registrationCode].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    <Tag color={STATUS_COLOR[row.status]}>{STATUS_LABEL[row.status]}</Tag>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
                    <div
                      style={{
                        flex: 1,
                        height: 6,
                        borderRadius: 3,
                        background: token.colorFillSecondary,
                      }}
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={row.percent}
                      aria-label={`Kelengkapan ${row.name}`}
                    >
                      <div
                        style={{
                          width: `${row.percent}%`,
                          height: '100%',
                          borderRadius: 3,
                          background: row.percent >= 100 ? token.colorSuccess : token.colorPrimary,
                        }}
                      />
                    </div>
                    <span style={{ fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
                      {row.percent}%
                    </span>
                    <Button
                      type="link"
                      style={{ paddingInline: 0 }}
                      onClick={() => setOpenStudentId(row.studentId)}
                    >
                      {canWrite ? (row.status === 'empty' ? 'Nilai' : 'Buka') : 'Lihat'}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
              <Pagination
                current={page}
                pageSize={pageSize}
                total={filtered.length}
                onChange={setPage}
                showSizeChanger={false}
              />
            </div>
          </>
        ) : (
          <Table<RowModel>
            rowKey="studentId"
            columns={columns}
            dataSource={paged}
            pagination={{
              current: page,
              pageSize,
              total: filtered.length,
              onChange: setPage,
              showSizeChanger: false,
            }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} /> }}
            scroll={{ x: true }}
          />
        )}
      </Card>

      <AssessmentDrawer
        open={Boolean(openRow)}
        student={openRoster}
        assessment={openRow?.assessment ?? null}
        onNavigate={handleNavigate}
        canGoPrev={openIndex > 0}
        canGoNext={openIndex >= 0 && openIndex < paged.length - 1}
        academicYearId={year?.id ?? null}
        academicYearName={year?.name ?? null}
        semester={semester}
        groupId={openRow?.groupId ?? null}
        classId={openRow?.assessment?.class_id ?? null}
        teacherId={openTeacherId}
        teacherName={openTeacherName}
        isLockedYear={isLocked}
        readOnly={!canWrite}
        saving={saveMutation.isPending}
        finalizing={finalizeMutation.isPending}
        onSave={handleSave}
        onFinalize={handleFinalize}
        onClose={() => setOpenStudentId(null)}
      />
    </div>
  )
}

/** Pesan terkunci; kecil dan tidak memakai Alert agar tidak terbaca sebagai error. */
function ApiMessage({ text, token }: { text: string; token: ReturnType<typeof theme.useToken>['token'] }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span
        aria-hidden
        style={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          background: token.colorWarning,
          flex: 'none',
        }}
      />
      <span style={{ fontSize: 13, color: token.colorTextSecondary }}>{text}</span>
    </div>
  )
}
