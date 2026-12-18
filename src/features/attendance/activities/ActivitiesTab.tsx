import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Alert,
  App,
  Button,
  Card,
  DatePicker,
  Empty,
  Grid,
  Select,
  Space,
  Tag,
  Tooltip,
  Typography,
  theme,
} from 'antd'
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined,
  LeftOutlined,
  RightOutlined,
  SaveOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  UndoOutlined,
} from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { LoadingBlock } from '../../../shared/components/LoadingBlock'
import { StatChip } from '../../../shared/components/StatChip'
import { usePermissions, useProfile } from '../../../shared/hooks/useProfile'
import { logAudit } from '../../../shared/utils/auditLogger'
import { useReportCardClasses, useReportCardStudents } from '../../report-cards/hooks'
import { useStudentDetail } from '../../students/useStudentDetail'
import { ActivityCards } from './ActivityCards'
import { ActivityTable } from './ActivityTable'
import { ACTIVITY_KEYS } from './constants'
import { useDailyActivities, useSaveDailyActivities } from './hooks'
import {
  activityMarksEqual,
  cycleActivityMark,
  setActivityMark,
  summarizeActivityMarks,
} from './marks'
import type {
  ActivityKey,
  ActivityStatus,
  DailyActivityUpsert,
  StudentActivityMarks,
} from './types'

const CLASS_PARAM = 'activity_class'
const DATE_PARAM = 'activity_date'

function parseDate(raw: string | null): Dayjs {
  if (!raw) return dayjs()
  const parsed = dayjs(raw)
  return parsed.isValid() ? parsed : dayjs()
}

/**
 * Tab Kegiatan Harian di halaman Absensi.
 * Mencatat kehadiran sholat fardhu 5x, piket pagi/sore, dan sholat malam
 * (tahajjud) per santri per tanggal. Satu sel bersiklus
 * kosong -> H (terlaksana) -> U (uzur) -> A (alpa) -> kosong.
 */
export function ActivitiesTab({ active = true }: { active?: boolean }) {
  const { message, modal } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite } = usePermissions()
  const { profile } = useProfile()
  const { open: openStudentDetail } = useStudentDetail()
  const [searchParams, setSearchParams] = useSearchParams()

  const [classId, setClassId] = useState<string | undefined>(
    () => searchParams.get(CLASS_PARAM) ?? undefined,
  )
  const [date, setDate] = useState<Dayjs>(() => parseDate(searchParams.get(DATE_PARAM)))
  const dateStr = date.format('YYYY-MM-DD')
  const todayStr = dayjs().format('YYYY-MM-DD')

  const syncParams = (nextClass: string | undefined, nextDate: Dayjs) => {
    const sp = new URLSearchParams(searchParams)
    if (nextClass) sp.set(CLASS_PARAM, nextClass)
    else sp.delete(CLASS_PARAM)
    sp.set(DATE_PARAM, nextDate.format('YYYY-MM-DD'))
    sp.set('tab', 'activities')
    setSearchParams(sp, { replace: true })
  }

  const classesQuery = useReportCardClasses()
  const studentsQuery = useReportCardStudents(classId)
  const students = useMemo(() => studentsQuery.data ?? [], [studentsQuery.data])
  const rowsQuery = useDailyActivities(classId, dateStr)
  const saveMutation = useSaveDailyActivities()

  const [drafts, setDrafts] = useState<Record<string, StudentActivityMarks>>({})

  const savedByStudent = useMemo(
    () =>
      new Map<string, StudentActivityMarks>(
        (rowsQuery.data ?? []).map((row) => [row.student_id, row.marks]),
      ),
    [rowsQuery.data],
  )

  const getMarks = (studentId: string): StudentActivityMarks =>
    drafts[studentId] ?? savedByStudent.get(studentId) ?? {}

  const dirtyEntries = useMemo(() => {
    const entries: Array<[string, StudentActivityMarks]> = []
    for (const [studentId, marks] of Object.entries(drafts)) {
      const saved = savedByStudent.get(studentId) ?? {}
      if (!activityMarksEqual(marks, saved)) entries.push([studentId, marks])
    }
    return entries
  }, [drafts, savedByStudent])
  const dirtyCount = dirtyEntries.length

  const totals = useMemo(() => {
    let filledStudents = 0
    let H = 0
    let U = 0
    let A = 0
    for (const s of students) {
      const marks = drafts[s.id] ?? savedByStudent.get(s.id) ?? {}
      const summary = summarizeActivityMarks(marks)
      if (summary.filled > 0) filledStudents += 1
      H += summary.H
      U += summary.U
      A += summary.A
    }
    return { filledStudents, H, U, A }
  }, [students, drafts, savedByStudent])

  useEffect(() => {
    if (dirtyCount === 0) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirtyCount])

  const guarded = (next: () => void) => {
    if (dirtyCount === 0) {
      next()
      return
    }
    modal.confirm({
      title: 'Buang perubahan absensi?',
      content: `${dirtyCount} santri punya perubahan yang belum disimpan. Mengganti kelas atau tanggal akan membuang perubahan tersebut.`,
      okText: 'Buang & Lanjut',
      okButtonProps: { danger: true },
      cancelText: 'Batal',
      onOk: () => {
        setDrafts({})
        next()
      },
    })
  }

  const handleClassChange = (value: string | undefined) => {
    guarded(() => {
      setClassId(value)
      setDrafts({})
      syncParams(value, date)
    })
  }

  const handleDateChange = (value: Dayjs | null) => {
    if (!value) return
    guarded(() => {
      setDate(value)
      setDrafts({})
      syncParams(classId, value)
    })
  }

  const updateMarks = (
    studentId: string,
    updater: (marks: StudentActivityMarks) => StudentActivityMarks,
  ) => {
    if (!canWrite) return
    setDrafts((prev) => {
      const base = prev[studentId] ?? savedByStudent.get(studentId) ?? {}
      return { ...prev, [studentId]: updater(base) }
    })
  }

  const cycleCell = (studentId: string, key: ActivityKey) => {
    updateMarks(studentId, (marks) => cycleActivityMark(marks, key))
  }

  const clearCell = (studentId: string, key: ActivityKey) => {
    updateMarks(studentId, (marks) => setActivityMark(marks, key, ''))
  }

  const fillAll = (status: ActivityStatus | '') => {
    if (!canWrite || students.length === 0) return
    const next: Record<string, StudentActivityMarks> = {}
    for (const s of students) {
      if (status === '') {
        next[s.id] = {}
        continue
      }
      const marks: StudentActivityMarks = {}
      for (const key of ACTIVITY_KEYS) marks[key] = status
      next[s.id] = marks
    }
    setDrafts(next)
  }

  const fillActivityForAll = (key: ActivityKey, status: ActivityStatus | '') => {
    if (!canWrite || students.length === 0) return
    setDrafts((prev) => {
      const next = { ...prev }
      for (const s of students) {
        const base = prev[s.id] ?? savedByStudent.get(s.id) ?? {}
        next[s.id] = setActivityMark(base, key, status)
      }
      return next
    })
  }

  const handleSave = () => {
    if (!classId || dirtyEntries.length === 0) return
    const payload: DailyActivityUpsert[] = dirtyEntries.map(([studentId, marks]) => ({
      student_id: studentId,
      class_id: classId,
      date: dateStr,
      marks,
      updated_by: profile?.id ?? null,
    }))
    saveMutation.mutate(payload, {
      onSuccess: () => {
        message.success(`Absensi kegiatan ${date.format('DD MMM YYYY')} tersimpan`)
        setDrafts({})
        void logAudit({
          action: 'UPDATE',
          source: 'OPERATIONAL',
          tableName: 'student_daily_activities',
          newData: { class_id: classId, date: dateStr, students: payload.length },
        })
      },
      onError: (err: Error) => message.error(err.message || 'Gagal menyimpan absensi kegiatan'),
    })
  }

  const retry = () => {
    void classesQuery.refetch()
    void studentsQuery.refetch()
    void rowsQuery.refetch()
  }

  const hasClass = Boolean(classId)
  const className = useMemo(
    () => (classesQuery.data ?? []).find((c) => c.id === classId)?.name,
    [classesQuery.data, classId],
  )
  const hasError = studentsQuery.isError || rowsQuery.isError
  const loading = studentsQuery.isLoading || rowsQuery.isLoading

  if (!active) return null

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <Card styles={{ body: { padding: isMobile ? 12 : '12px 16px' } }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <Space wrap size={8}>
            <Space size={6}>
              <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
                Kelas
              </Typography.Text>
              <Select
                placeholder="Pilih kelas"
                showSearch
                optionFilterProp="label"
                loading={classesQuery.isLoading}
                style={{
                  minWidth: isMobile ? 0 : 180,
                  width: isMobile ? '100%' : undefined,
                }}
                value={classId}
                onChange={(v) => handleClassChange(v as string | undefined)}
                options={(classesQuery.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
                aria-label="Pilih kelas"
              />
            </Space>
            <Space size={6}>
              <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
                Tanggal
              </Typography.Text>
              <Button
                icon={<LeftOutlined />}
                aria-label="Hari sebelumnya"
                onClick={() => handleDateChange(date.subtract(1, 'day'))}
                style={isMobile ? { minWidth: 44, height: 44 } : undefined}
              />
              <DatePicker
                value={date}
                onChange={handleDateChange}
                allowClear={false}
                format="DD MMM YYYY"
                style={{ width: 150 }}
                aria-label="Pilih tanggal"
              />
              <Button
                icon={<RightOutlined />}
                aria-label="Hari berikutnya"
                onClick={() => handleDateChange(date.add(1, 'day'))}
                style={isMobile ? { minWidth: 44, height: 44 } : undefined}
              />
              {dateStr !== todayStr && (
                <Button onClick={() => handleDateChange(dayjs())}>Hari Ini</Button>
              )}
            </Space>
          </Space>

          <div
            style={{
              marginLeft: isMobile ? 0 : 'auto',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 8,
              width: isMobile ? '100%' : undefined,
            }}
          >
            {dirtyCount > 0 && (
              <Tag color="processing" style={{ margin: 0 }}>
                {dirtyCount} santri belum disimpan
              </Tag>
            )}
            {canWrite && hasClass && students.length > 0 && (
              <Button
                icon={<ThunderboltOutlined />}
                onClick={() => fillAll('H')}
                style={isMobile ? { flex: '1 1 160px', height: 44 } : undefined}
              >
                Tandai Semua Terlaksana
              </Button>
            )}
            {canWrite && dirtyCount > 0 && (
              <Tooltip title="Kembalikan ke data tersimpan">
                <Button
                  icon={<UndoOutlined />}
                  onClick={() => setDrafts({})}
                  aria-label="Batalkan perubahan"
                  style={isMobile ? { minWidth: 44, height: 44 } : undefined}
                />
              </Tooltip>
            )}
            {canWrite && hasClass && students.length > 0 && (
              <Button
                type="primary"
                icon={<SaveOutlined />}
                onClick={handleSave}
                loading={saveMutation.isPending}
                disabled={dirtyCount === 0}
                style={isMobile ? { flex: '1 1 140px', height: 44 } : undefined}
              >
                Simpan Absensi
              </Button>
            )}
          </div>
        </div>
        {hasClass && (
          <div style={{ marginTop: 8, fontSize: 12.5, color: token.colorTextSecondary }}>
            {className ?? 'Kelas'} · {date.format('DD MMM YYYY')} · {students.length} santri ·{' '}
            {ACTIVITY_KEYS.length} kegiatan
          </div>
        )}
      </Card>

      {hasClass && !hasError && (
        <Space wrap size={8}>
          <StatChip
            icon={<TeamOutlined />}
            label="Santri"
            value={students.length}
            color="indigo"
            loading={loading}
          />
          <StatChip
            icon={<CheckCircleOutlined />}
            label="Terisi"
            value={`${totals.filledStudents}/${students.length}`}
            color="sky"
            loading={loading}
          />
          <StatChip
            icon={<CheckCircleOutlined />}
            label="Terlaksana"
            value={totals.H}
            color="emerald"
            loading={loading}
          />
          <StatChip
            icon={<ExclamationCircleOutlined />}
            label="Uzur"
            value={totals.U}
            color="amber"
            loading={loading}
          />
          <StatChip
            icon={<CloseCircleOutlined />}
            label="Alpa"
            value={totals.A}
            color="rose"
            loading={loading}
          />
        </Space>
      )}

      {!hasClass ? (
        <Card>
          <Empty description="Pilih kelas untuk mulai mengisi absensi kegiatan harian" />
        </Card>
      ) : hasError ? (
        <Alert
          type="error"
          showIcon
          message="Gagal memuat absensi kegiatan"
          description={
            (studentsQuery.error as Error | null)?.message ||
            (rowsQuery.error as Error | null)?.message ||
            'Periksa koneksi lalu coba lagi.'
          }
          action={
            <Button size="small" onClick={retry}>
              Coba lagi
            </Button>
          }
        />
      ) : loading ? (
        <Card>
          <LoadingBlock minHeight={260} />
        </Card>
      ) : students.length === 0 ? (
        <Card>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Kelas ini belum punya santri"
          />
        </Card>
      ) : (
        <Card styles={{ body: { padding: isMobile ? 12 : undefined } }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 8,
              marginBottom: 12,
              fontSize: 12.5,
              color: token.colorTextSecondary,
            }}
          >
            <span>
              Klik kotak untuk berganti status: kosong, H Terlaksana, U Uzur, A Alpa, lalu kosong lagi.
            </span>
            {canWrite && (
              <span>
                Klik kanan menghapus status. Klik judul kegiatan untuk mengisi satu kolom ke semua santri.
              </span>
            )}
          </div>

          {isMobile ? (
            <ActivityCards
              students={students}
              getMarks={getMarks}
              onChange={cycleCell}
              readOnly={!canWrite}
              onOpenStudent={openStudentDetail}
              emptyText="Kelas ini belum punya santri"
            />
          ) : (
            <ActivityTable
              students={students}
              getMarks={getMarks}
              canWrite={canWrite}
              onCycle={cycleCell}
              onClear={clearCell}
              onFillActivity={fillActivityForAll}
              onOpenStudent={openStudentDetail}
            />
          )}
        </Card>
      )}
    </div>
  )
}
