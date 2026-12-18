import { useMemo, useState } from 'react'
import { localDateOnly } from '../../../shared/utils/dateOnly'
import {
  Button,
  Card,
  Empty,
  Grid,
  Input,
  Segmented,
  Select,
  Space,
  Table,
  Tooltip,
  theme,
  type TableColumnsType,
} from 'antd'
import {
  BookOutlined,
  CheckCircleOutlined,
  DownloadOutlined,
  EditOutlined,
  SearchOutlined,
  TeamOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import Papa from 'papaparse'
import { StatChip } from '../../../shared/components/StatChip'
import { StatusTag } from '../../../shared/components/StatusTag'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useUrlFilter } from '../../../shared/hooks/useUrlFilter'
import { useAcademicYearsBrief, useClassSubjectsByYear } from '../../classes/hooks'
import { useEmployees } from '../hooks'
import { AssignModal } from '../components/AssignModal'
import { LoadListMobile } from '../components/LoadListMobile'
import type { Employee } from '../types'

interface EmployeeLoadRow {
  teacherId: string
  teacherName: string
  subjectName: string | null
  assignments: {
    classId: string
    className: string
    subjectId: string
    subjectName: string
    weeklyHours: number
  }[]
  totalHours: number
  classCount: number
}

interface ClassCoverageRow {
  classId: string
  className: string
  grade: string | null
  subjects: {
    subjectId: string
    subjectName: string
    teacherName: string | null
    weeklyHours: number
  }[]
  missingTeacherCount: number
  totalHours: number
}

interface AssignmentGroup {
  subjectId: string
  subjectName: string
  classes: string[]
  totalHours: number
  minHours: number
  maxHours: number
}

const MAX_VISIBLE_SUBJECTS = 4

function groupAssignments(assignments: EmployeeLoadRow['assignments']): AssignmentGroup[] {
  const map = new Map<string, AssignmentGroup & { classSet: Set<string> }>()
  for (const a of assignments) {
    const existing = map.get(a.subjectId)
    if (existing) {
      existing.classSet.add(a.className)
      existing.totalHours += a.weeklyHours
      existing.minHours = Math.min(existing.minHours, a.weeklyHours)
      existing.maxHours = Math.max(existing.maxHours, a.weeklyHours)
    } else {
      map.set(a.subjectId, {
        subjectId: a.subjectId,
        subjectName: a.subjectName,
        classes: [],
        classSet: new Set([a.className]),
        totalHours: a.weeklyHours,
        minHours: a.weeklyHours,
        maxHours: a.weeklyHours,
      })
    }
  }
  return [...map.values()].map((g) => ({
    subjectId: g.subjectId,
    subjectName: g.subjectName,
    classes: [...g.classSet].sort((a, b) => a.localeCompare(b, 'id', { numeric: true })),
    totalHours: g.totalHours,
    minHours: g.minHours,
    maxHours: g.maxHours,
  }))
}

export function WorkloadTab({ active }: { active: boolean }) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite } = usePermissions()

  const yearsQuery = useAcademicYearsBrief()
  const activeYear = useMemo(
    () => yearsQuery.data?.find((y) => y.is_active) ?? yearsQuery.data?.[0],
    [yearsQuery.data],
  )
  const [selectedYearId, setSelectedYearId] = useState<string | undefined>()
  const effectiveYearId = selectedYearId ?? activeYear?.id

  const [viewMode, setViewMode] = useUrlFilter('loadMode')
  const [search, setSearch] = useUrlFilter('loadSearch')
  const [assignTeacher, setAssignTeacher] = useState<Employee | null>(null)
  const [expandedClasses, setExpandedClasses] = useState<Set<string>>(() => new Set())

  // `loadMode` disimpan sebagai teks bebas di URL; normalisasi ke dua nilai sah.
  const mode: 'teacher' | 'class' = viewMode === 'class' ? 'class' : 'teacher'
  const setMode = (next: 'teacher' | 'class') => setViewMode(next)

  const csQuery = useClassSubjectsByYear(effectiveYearId)
  const classSubjects = useMemo(() => csQuery.data ?? [], [csQuery.data])

  const teachersQuery = useEmployees({ page: 1, pageSize: 1000 })
  const allTeachers = useMemo(() => teachersQuery.data?.data ?? [], [teachersQuery.data])

  // Agregasi Per Guru
  const teacherRows: EmployeeLoadRow[] = useMemo(() => {
    const map = new Map<string, EmployeeLoadRow>()

    // Init semua guru aktif
    for (const t of allTeachers) {
      if (t.status !== 'active') continue
      map.set(t.id, {
        teacherId: t.id,
        teacherName: t.name,
        subjectName: t.subject,
        assignments: [],
        totalHours: 0,
        classCount: 0,
      })
    }

    // Isi dari class_subjects
    for (const cs of classSubjects) {
      if (!cs.employee_id) continue
      const entry = map.get(cs.employee_id)
      if (entry) {
        const hours = cs.subjects?.weekly_hours ?? 0
        entry.assignments.push({
          classId: cs.class_id,
          className: cs.classes?.name ?? '—',
          subjectId: cs.subject_id,
          subjectName: cs.subjects?.name ?? '—',
          weeklyHours: hours,
        })
        entry.totalHours += hours
        entry.classCount += 1
      }
    }

    return [...map.values()].sort(
      (a, b) => b.totalHours - a.totalHours || a.teacherName.localeCompare(b.teacherName, 'id'),
    )
  }, [allTeachers, classSubjects])

  // Agregasi Per Kelas
  const classRows: ClassCoverageRow[] = useMemo(() => {
    const map = new Map<string, ClassCoverageRow>()

    for (const cs of classSubjects) {
      const clsName = cs.classes?.name ?? '—'
      const entry = map.get(cs.class_id) ?? {
        classId: cs.class_id,
        className: clsName,
        grade: cs.classes?.grade ?? null,
        subjects: [],
        missingTeacherCount: 0,
        totalHours: 0,
      }

      const hours = cs.subjects?.weekly_hours ?? 0
      entry.subjects.push({
        subjectId: cs.subject_id,
        subjectName: cs.subjects?.name ?? '—',
        teacherName: cs.employees?.name ?? null,
        weeklyHours: hours,
      })
      entry.totalHours += hours
      if (!cs.employee_id) entry.missingTeacherCount += 1

      map.set(cs.class_id, entry)
    }

    return [...map.values()].sort((a, b) => a.className.localeCompare(b.className, 'id'))
  }, [classSubjects])

  const filteredTeacherRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return teacherRows
    return teacherRows.filter(
      (r) =>
        r.teacherName.toLowerCase().includes(q) ||
        (r.subjectName && r.subjectName.toLowerCase().includes(q)) ||
        r.assignments.some(
          (a) => a.subjectName.toLowerCase().includes(q) || a.className.toLowerCase().includes(q),
        ),
    )
  }, [teacherRows, search])

  const filteredClassRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return classRows
    return classRows.filter(
      (r) =>
        r.className.toLowerCase().includes(q) ||
        r.subjects.some(
          (s) =>
            s.subjectName.toLowerCase().includes(q) ||
            (s.teacherName && s.teacherName.toLowerCase().includes(q)),
        ),
    )
  }, [classRows, search])

  const pgTeacher = useTablePagination(filteredTeacherRows.length, {
    label: 'guru',
    defaultPageSize: 10,
  })
  const pgClass = useTablePagination(filteredClassRows.length, {
    label: 'kelas',
    defaultPageSize: 10,
  })

  const stats = useMemo(() => {
    const teachingCount = teacherRows.filter((r) => r.totalHours > 0).length
    const idleCount = teacherRows.filter((r) => r.totalHours === 0).length
    const totalSchoolHours = teacherRows.reduce((s, r) => s + r.totalHours, 0)
    const missingTeachersTotal = classRows.reduce((s, r) => s + r.missingTeacherCount, 0)
    return { teachingCount, idleCount, totalSchoolHours, missingTeachersTotal }
  }, [teacherRows, classRows])

  const handleExportCsv = () => {
    if (mode === 'teacher') {
      const header = ['Nama Guru', 'Mapel Utama', 'Total JP/Minggu', 'Jumlah Kelas', 'Daftar Kelas & Mapel']
      const data = filteredTeacherRows.map((r) => [
        r.teacherName,
        r.subjectName ?? '-',
        r.totalHours,
        r.classCount,
        r.assignments.map((a) => `${a.subjectName} (${a.className})`).join('; '),
      ])
      const csv = Papa.unparse({ fields: header, data })
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `beban-mengajar-guru-${localDateOnly()}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } else {
      const header = ['Kelas', 'Tingkat', 'Total JP', 'Mapel Belum Ada Guru', 'Rincian Mapel']
      const data = filteredClassRows.map((r) => [
        r.className,
        r.grade ?? '-',
        r.totalHours,
        r.missingTeacherCount,
        r.subjects.map((s) => `${s.subjectName}: ${s.teacherName ?? 'BELUM ADA GURU'}`).join('; '),
      ])
      const csv = Papa.unparse({ fields: header, data })
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `cakupan-mapel-kelas-${localDateOnly()}.csv`
      a.click()
      URL.revokeObjectURL(url)
    }
  }

  const toggleClassExpanded = (classId: string) => {
    setExpandedClasses((prev) => {
      const next = new Set(prev)
      if (next.has(classId)) next.delete(classId)
      else next.add(classId)
      return next
    })
  }

  const teacherColumns: TableColumnsType<EmployeeLoadRow> = [
    {
      title: 'Guru',
      key: 'teacher',
      width: 240,
      render: (_, r) => {
        const teacherObj = allTeachers.find((t) => t.id === r.teacherId)
        return (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, minWidth: 0 }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                title={r.teacherName}
                style={{
                  fontWeight: 600,
                  fontSize: 14,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {r.teacherName}
              </div>
              {r.subjectName && (
                <div
                  title={r.subjectName}
                  style={{
                    fontSize: 12,
                    color: token.colorTextTertiary,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Mapel: {r.subjectName}
                </div>
              )}
            </div>
            {canWrite && teacherObj && (
              <Tooltip title="Atur Beban Mengajar">
                <Button
                  type="text"
                  size="small"
                  aria-label={`Atur beban mengajar ${r.teacherName}`}
                  icon={<EditOutlined />}
                  onClick={() => setAssignTeacher(teacherObj)}
                  style={{ flexShrink: 0 }}
                />
              </Tooltip>
            )}
          </div>
        )
      },
    },
    {
      title: 'Beban Mengajar',
      key: 'assignments',
      render: (_, r) => {
        const groups = groupAssignments(r.assignments)
        if (groups.length === 0) {
          return (
            <span style={{ color: token.colorTextTertiary, fontStyle: 'italic' }}>
              Belum ada jam mengajar
            </span>
          )
        }
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
            {groups.map((g) => (
              <div
                key={g.subjectId}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                  padding: '6px 10px',
                  border: `1px solid ${token.colorBorderSecondary}`,
                  borderRadius: 8,
                  background: token.colorBgContainer,
                }}
              >
                <span style={{ fontWeight: 600, fontSize: 13 }}>{g.subjectName}</span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '1px 6px',
                    borderRadius: 6,
                    background: token.colorPrimaryBg,
                    color: token.colorPrimary,
                    fontSize: 11.5,
                    fontWeight: 600,
                    fontVariantNumeric: 'tabular-nums',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {g.totalHours} JP
                </span>
                <span
                  title={g.classes.join(', ')}
                  style={{
                    flex: '1 1 160px',
                    minWidth: 0,
                    fontSize: 12.5,
                    color: token.colorTextSecondary,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {g.classes.join(', ')}
                </span>
                {g.minHours !== g.maxHours && (
                  <span
                    style={{
                      fontSize: 12,
                      color: token.colorTextTertiary,
                      whiteSpace: 'nowrap',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    ({g.minHours}–{g.maxHours} JP)
                  </span>
                )}
              </div>
            ))}
          </div>
        )
      },
    },
  ]

  const classColumns: TableColumnsType<ClassCoverageRow> = [
    {
      title: 'Kelas',
      key: 'class',
      width: 230,
      render: (_, r) => (
        <div style={{ minWidth: 0 }}>
          <div
            title={r.className}
            style={{
              fontWeight: 600,
              fontSize: 14,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {r.className}
          </div>
          {r.grade && (
            <div style={{ fontSize: 12, color: token.colorTextTertiary }}>Tingkat {r.grade}</div>
          )}
          <div
            style={{
              fontSize: 12,
              color: token.colorTextTertiary,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {r.totalHours} JP/minggu · {r.subjects.length} mapel
          </div>
        </div>
      ),
    },
    {
      title: 'Mapel & Guru Pengampu',
      key: 'subjects',
      render: (_, r) => {
        const isExpanded = expandedClasses.has(r.classId)
        const visibleSubjects = isExpanded
          ? r.subjects
          : r.subjects.slice(0, MAX_VISIBLE_SUBJECTS)
        const hiddenCount = r.subjects.length - MAX_VISIBLE_SUBJECTS
        const chipStyle = {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          maxWidth: '100%',
          padding: '6px 10px',
          borderRadius: 8,
          border: `1px solid ${token.colorBorderSecondary}`,
          background: token.colorBgContainer,
          fontSize: 12.5,
          lineHeight: 1.3,
        }
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            {visibleSubjects.map((s, index) =>
              s.teacherName ? (
                <span key={`${s.subjectId}-${index}`} style={chipStyle}>
                  <span style={{ fontWeight: 600 }}>{s.subjectName}:</span>
                  <span style={{ color: token.colorTextSecondary }}>{s.teacherName}</span>
                </span>
              ) : (
                <span
                  key={`${s.subjectId}-${index}`}
                  style={{
                    ...chipStyle,
                    borderColor: token.colorWarningBorder,
                    background: token.colorWarningBg,
                    color: token.colorWarningTextActive,
                  }}
                >
                  <WarningOutlined />
                  <span style={{ fontWeight: 600 }}>{s.subjectName}:</span>
                  <span>Belum ada guru</span>
                </span>
              ),
            )}
            {r.subjects.length > MAX_VISIBLE_SUBJECTS && (
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => toggleClassExpanded(r.classId)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: 'none',
                  background: token.colorPrimaryBg,
                  color: token.colorPrimary,
                  fontFamily: 'inherit',
                  fontSize: 12.5,
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                {isExpanded ? 'Tampilkan lebih sedikit' : `+${hiddenCount} mapel lainnya`}
              </button>
            )}
          </div>
        )
      },
    },
    {
      title: 'Status',
      key: 'status',
      width: 150,
      align: 'center',
      render: (_, r) =>
        r.missingTeacherCount === 0 ? (
          <StatusTag color="green" icon={<CheckCircleOutlined />}>
            Lengkap
          </StatusTag>
        ) : (
          <Tooltip title={`${r.missingTeacherCount} mapel belum ada guru`}>
            <span>
              <StatusTag color="orange" icon={<WarningOutlined />}>
                Tidak lengkap
              </StatusTag>
            </span>
          </Tooltip>
        ),
    },
  ]

  // Aksi halaman di ujung kanan tab bar (judul & subtitle dirender shell EmployeesPage)
  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Select
        style={{ width: 170 }}
        value={effectiveYearId}
        onChange={setSelectedYearId}
        loading={yearsQuery.isPending}
        options={(yearsQuery.data ?? []).map((y) => ({
          value: y.id,
          label: `${y.name}${y.is_active ? ' (Aktif)' : ''}`,
        }))}
      />
      <Tooltip title="Ekspor beban mengajar (CSV)">
        <Button icon={<DownloadOutlined />} onClick={handleExportCsv} />
      </Tooltip>
    </Space>,
  )

  return (
    <div>
      {/* Judul & subtitle dirender shell EmployeesPage (di atas tab bar); aksi halaman di ujung kanan tab bar */}
      {tabActions}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <StatChip
          icon={<TeamOutlined />}
          label="Guru Mengajar"
          value={stats.teachingCount}
          color="indigo"
          loading={teachersQuery.isPending || csQuery.isPending}
        />
        <StatChip
          icon={<BookOutlined />}
          label="Total JP Sekolah"
          value={`${stats.totalSchoolHours} JP`}
          color="emerald"
          loading={csQuery.isPending}
        />
        <StatChip
          icon={<TeamOutlined />}
          label="Guru Tanpa Jam"
          value={stats.idleCount}
          color={stats.idleCount > 0 ? 'amber' : 'slate'}
          loading={teachersQuery.isPending || csQuery.isPending}
        />
        <StatChip
          icon={<WarningOutlined />}
          label="Mapel Belum Ada Guru"
          value={stats.missingTeachersTotal}
          color={stats.missingTeachersTotal > 0 ? 'rose' : 'slate'}
          loading={csQuery.isPending}
        />
      </div>

      <Card>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 14,
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <Segmented
            value={mode}
            onChange={(v) => setMode(v as 'teacher' | 'class')}
            options={[
              { label: 'Beban Per Guru', value: 'teacher', icon: <TeamOutlined /> },
              { label: 'Cakupan Per Kelas', value: 'class', icon: <BookOutlined /> },
            ]}
          />
          <Input
            placeholder={
              mode === 'teacher'
                ? 'Cari nama guru, mapel, atau kelas…'
                : 'Cari nama kelas atau mapel…'
            }
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 280 }}
          />
        </div>

        {isMobile ? (
          <LoadListMobile
            mode={mode}
            teacherRows={filteredTeacherRows}
            classRows={filteredClassRows}
            loading={teachersQuery.isPending || csQuery.isPending}
            canWrite={canWrite}
            pagination={
              mode === 'teacher'
                ? { page: pgTeacher.page, pageSize: pgTeacher.pageSize }
                : { page: pgClass.page, pageSize: pgClass.pageSize }
            }
            onPageChange={mode === 'teacher' ? pgTeacher.setPage : pgClass.setPage}
            onAssign={(teacherId) =>
              setAssignTeacher(allTeachers.find((t) => t.id === teacherId) ?? null)
            }
          />
        ) : mode === 'teacher' ? (
          <Table<EmployeeLoadRow>
            rowKey="teacherId"
            size="middle"
            showHeader={false}
            tableLayout="fixed"
            columns={teacherColumns}
            dataSource={filteredTeacherRows}
            loading={teachersQuery.isPending || csQuery.isPending}
            pagination={pgTeacher.pagination}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Tidak ada data beban mengajar"
                />
              ),
            }}
          />
        ) : (
          <Table<ClassCoverageRow>
            rowKey="classId"
            size="middle"
            showHeader={false}
            tableLayout="fixed"
            columns={classColumns}
            dataSource={filteredClassRows}
            loading={csQuery.isPending}
            pagination={pgClass.pagination}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Tidak ada kelas pada tahun ajaran ini"
                />
              ),
            }}
          />
        )}
      </Card>

      <AssignModal
        open={!!assignTeacher}
        teacher={assignTeacher}
        academicYear={yearsQuery.data?.find((y) => y.id === effectiveYearId) ?? null}
        onClose={() => setAssignTeacher(null)}
      />
    </div>
  )
}
