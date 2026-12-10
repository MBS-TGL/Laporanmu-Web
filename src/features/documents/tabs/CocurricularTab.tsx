import { useMemo, useState } from 'react'
import dayjs from 'dayjs'
import {
  App,
  Button,
  Card,
  DatePicker,
  Empty,
  Grid,
  Input,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  type TableColumnsType,
} from 'antd'
import { SaveOutlined } from '@ant-design/icons'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useAppSetting } from '../../../shared/hooks/useAppSettings'
import {
  useActiveAcademicYear,
  useCocurricularDims,
  useCocurricularMeetingScores,
  useCocurricularScores,
  useSaveCocurricularMeetingScores,
  useSaveCocurricularScores,
} from '../hooks'
import { useReportCardClasses, useReportCardStudents } from '../../report-cards/hooks'
import { CocurricularListMobile } from '../components/CocurricularListMobile'
import {
  COCURRICULAR_PREDICATES,
  type CocurricularMeetingInput,
  type CocurricularPredicate,
  type CocurricularScoreInput,
} from '../api'

type Semester = 'Odd' | 'Even'

interface StudentRow {
  id: string
  name: string
  registration_code?: string
}

/** Input kokurikuler: satu dimensi per tampilan, bukan grid 8 kolom. */
export function CocurricularTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()

  const [classId, setClassId] = useState<string | undefined>()
  const [semester, setSemester] = useState<Semester>('Odd')
  const [dimId, setDimId] = useState<string | undefined>()
  const [meetingDate, setMeetingDate] = useState(() => dayjs().format('YYYY-MM-DD'))
  /** Kunci `${studentId}:${dimId}` → predikat & deskripsi lokal */
  const [drafts, setDrafts] = useState<Map<string, { predicate: CocurricularPredicate; description: string }>>(new Map())

  const activeYear = useActiveAcademicYear()
  const ayId = activeYear.data?.id

  const modeSetting = useAppSetting<{ mode?: string }>('cocurricular.mode', { mode: 'semester' })
  const mode = modeSetting.mode === 'meeting' ? 'meeting' : 'semester'

  const classesQuery = useReportCardClasses()
  const studentsQuery = useReportCardStudents(classId)
  const dimsQuery = useCocurricularDims()
  const semesterScoresQuery = useCocurricularScores(classId, ayId, semester, mode === 'semester')
  const meetingScoresQuery = useCocurricularMeetingScores(
    classId,
    ayId,
    semester,
    meetingDate,
    mode === 'meeting',
  )
  const saveSemesterMutation = useSaveCocurricularScores()
  const saveMeetingMutation = useSaveCocurricularMeetingScores()
  const scoresQuery = mode === 'meeting' ? meetingScoresQuery : semesterScoresQuery
  const saving = mode === 'meeting' ? saveMeetingMutation.isPending : saveSemesterMutation.isPending

  const dims = useMemo(() => dimsQuery.data ?? [], [dimsQuery.data])
  const students = useMemo(() => studentsQuery.data ?? [], [studentsQuery.data])
  const selectedDim = dims.find((dim) => dim.id === dimId) ?? dims[0]

  const savedByCell = useMemo(() => {
    const map = new Map<string, { predicate: CocurricularPredicate; description: string | null }>()
    for (const row of scoresQuery.data ?? []) {
      map.set(`${row.student_id}:${row.dim_id}`, { predicate: row.predicate as CocurricularPredicate, description: row.description })
    }
    return map
  }, [scoresQuery.data])

  const cellValue = (studentId: string, dimensionId: string) => {
    const draft = drafts.get(`${studentId}:${dimensionId}`)
    if (draft) return draft
    const saved = savedByCell.get(`${studentId}:${dimensionId}`)
    if (saved) return { predicate: saved.predicate, description: saved.description ?? '' }
    return null
  }

  const setCell = (studentId: string, dimensionId: string, patch: Partial<{ predicate: CocurricularPredicate; description: string }>) => {
    const key = `${studentId}:${dimensionId}`
    const current = cellValue(studentId, dimensionId) ?? { predicate: 'Baik' as CocurricularPredicate, description: '' }
    setDrafts((prev) => new Map(prev).set(key, { ...current, ...patch }))
  }

  const dirtyCount = drafts.size

  const handleSave = () => {
    if (!ayId) {
      message.warning('Tahun ajaran aktif belum ditentukan')
      return
    }
    const base = [...drafts.entries()].map(([key, value]) => {
      const [studentId, keyDimId] = key.split(':')
      return {
        student_id: studentId,
        dim_id: keyDimId,
        academic_year_id: ayId,
        semester,
        predicate: value.predicate,
        description: value.description.trim() || null,
      }
    })

    if (mode === 'meeting') {
      const rows: CocurricularMeetingInput[] = base.map((row) => ({
        ...row,
        meeting_date: meetingDate,
      }))
      saveMeetingMutation.mutate(rows, {
        onSuccess: () => {
          message.success(`${rows.length} nilai pertemuan tersimpan`)
          setDrafts(new Map())
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menyimpan nilai pertemuan'),
      })
      return
    }

    const rows: CocurricularScoreInput[] = base
    saveSemesterMutation.mutate(rows, {
      onSuccess: () => {
        message.success(`${rows.length} nilai kokurikuler tersimpan`)
        setDrafts(new Map())
      },
      onError: (err: Error) => message.error(err.message || 'Gagal menyimpan nilai kokurikuler'),
    })
  }

  const pg = useTablePagination(students.length, { label: 'santri', defaultPageSize: 15 })

  const columns: TableColumnsType<StudentRow> = [
    {
      title: 'Santri',
      key: 'name',
      width: 280,
      render: (_, student) => (
        <div>
          <div style={{ fontWeight: 600 }}>{student.name}</div>
          {student.registration_code && (
            <div style={{ fontSize: 11.5, color: '#888' }}>{student.registration_code}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Predikat',
      key: 'predicate',
      width: 190,
      render: (_, student) => {
        const value = selectedDim ? cellValue(student.id, selectedDim.id) : null
        return (
          <Select
            style={{ width: '100%' }}
            placeholder="Pilih predikat"
            value={value?.predicate}
            options={COCURRICULAR_PREDICATES.map((p) => ({ value: p, label: p }))}
            disabled={!canWrite || !active || !selectedDim}
            onChange={(p) => selectedDim && setCell(student.id, selectedDim.id, { predicate: p })}
            aria-label={selectedDim ? `Predikat ${selectedDim.name} untuk ${student.name}` : undefined}
          />
        )
      },
    },
    {
      title: 'Deskripsi (opsional)',
      key: 'description',
      render: (_, student) => {
        const value = selectedDim ? cellValue(student.id, selectedDim.id) : null
        return (
          <Input
            placeholder="Catatan singkat untuk rapor"
            value={value?.description ?? ''}
            disabled={!canWrite || !active || !selectedDim}
            onChange={(event) => selectedDim && setCell(student.id, selectedDim.id, { description: event.target.value })}
            aria-label={selectedDim ? `Deskripsi ${selectedDim.name} untuk ${student.name}` : undefined}
          />
        )
      },
    },
  ]

  if (activeYear.isPending) {
    return <Typography.Text type="secondary">Memuat tahun ajaran…</Typography.Text>
  }
  if (!ayId) {
    return <Empty description="Belum ada tahun ajaran aktif. Aktifkan satu di menu Tahun Akademik." />
  }
  if (dims.length === 0) {
    return <Empty description="Belum ada dimensi kokurikuler. Atur di tab Profil Lulusan." />
  }

  const showDimensionPicker = screens.md !== false
  const pageStudents = students.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize)

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <Card styles={{ body: { padding: '12px 16px' } }}>
        <Space wrap size={10} align="center">
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Pilih kelas"
            style={{ minWidth: 190 }}
            value={classId}
            options={(classesQuery.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
            onChange={(v) => {
              setClassId(v)
              setDrafts(new Map())
            }}
            aria-label="Pilih kelas"
          />
          <Select
            style={{ width: 170 }}
            value={semester}
            options={[{ value: 'Odd', label: 'Semester Ganjil' }, { value: 'Even', label: 'Semester Genap' }]}
            onChange={(v) => {
              setSemester(v as Semester)
              setDrafts(new Map())
            }}
            aria-label="Pilih semester"
          />
          {mode === 'meeting' && (
            <DatePicker
              allowClear={false}
              placeholder="Tanggal pertemuan"
              value={dayjs(meetingDate)}
              onChange={(date) => {
                if (!date) return
                setMeetingDate(date.format('YYYY-MM-DD'))
                setDrafts(new Map())
              }}
            />
          )}
          {showDimensionPicker && (
            <Select
              showSearch
              optionFilterProp="label"
              style={{ minWidth: 260, maxWidth: 340 }}
              value={selectedDim?.id}
              options={dims.map((dim) => ({ value: dim.id, label: dim.name }))}
              onChange={setDimId}
              aria-label="Pilih dimensi"
            />
          )}
          <Tag color={dirtyCount > 0 ? 'orange' : 'default'}>{dirtyCount} perubahan belum disimpan</Tag>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            onClick={handleSave}
            disabled={!canWrite || dirtyCount === 0}
            loading={saving}
          >
            Simpan
          </Button>
        </Space>
        <Typography.Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 12 }}>
          {mode === 'meeting'
            ? 'Pilih tanggal pertemuan, lalu isi predikat dan deskripsi tiap santri. Nilai disimpan per tanggal.'
            : showDimensionPicker
              ? 'Pilih dimensi, lalu isi predikat dan deskripsi tiap santri. Nilai tersimpan per semester dan tahun ajaran aktif.'
              : 'Isi predikat dan deskripsi tiap dimensi. Nilai tersimpan per semester dan tahun ajaran aktif.'}
        </Typography.Text>
      </Card>

      {!classId ? (
        <Empty description="Pilih kelas untuk mulai mengisi nilai kokurikuler" />
      ) : studentsQuery.isError ? (
        <Card>
          <Typography.Text type="secondary">Gagal memuat santri kelas ini.</Typography.Text>
          <div style={{ marginTop: 8 }}>
            <Button size="small" onClick={() => void studentsQuery.refetch()}>
              Coba lagi
            </Button>
          </div>
        </Card>
      ) : !showDimensionPicker ? (
        <CocurricularListMobile
          students={pageStudents}
          total={students.length}
          dims={dims}
          loading={studentsQuery.isPending}
          canWrite={canWrite}
          active={active}
          page={pg.page}
          pageSize={pg.pageSize}
          onPageChange={pg.setPage}
          cellValue={cellValue}
          setCell={setCell}
        />
      ) : (
        <Table
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={students}
          loading={studentsQuery.isPending}
          pagination={pg.pagination}
          locale={{
            emptyText: <Empty description="Tidak ada santri aktif di kelas ini" />,
          }}
        />
      )}
    </div>
  )
}
