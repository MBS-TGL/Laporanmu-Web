import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  DatePicker,
  Empty,
  Input,
  Segmented,
  Select,
  Typography,
} from 'antd'
import { IdcardOutlined, PrinterOutlined } from '@ant-design/icons'
import type { Dayjs } from 'dayjs'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { useSchoolSettings } from '../../report-cards/hooks'
import { buildExamCards, buildNameLabels } from '../documents'
import { docSheetCss, printDocSheets } from '../../../shared/print/printDoc'
import type { DocPageSize } from '../../../shared/print/docPrint'
import { usePrintClasses, usePrintExams, usePrintStudents } from '../api'
import { DocPreview } from '../components/DocPreview'

type CardKind = 'exam' | 'label'

/** Kartu ujian dan label nama. Siswa per kelas, dicetak massal per lembar A4. */
export function CardsTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const classesQuery = usePrintClasses()
  const examsQuery = usePrintExams()
  const schoolQuery = useSchoolSettings()

  const [kind, setKind] = useState<CardKind>('exam')
  const [classId, setClassId] = useState<string | undefined>()
  const [examId, setExamId] = useState<string | undefined>()
  const [examDate, setExamDate] = useState<Dayjs | null>(null)
  const [room, setRoom] = useState('')
  const [session, setSession] = useState('')
  const [perRow, setPerRow] = useState(2)
  const [labelGrid, setLabelGrid] = useState('2x4')

  const studentsQuery = usePrintStudents(classId)
  const students = studentsQuery.data ?? []
  const selectedClass = useMemo(
    () => classesQuery.data?.find((row) => row.id === classId),
    [classesQuery.data, classId],
  )
  const selectedExam = useMemo(
    () => examsQuery.data?.find((row) => row.id === examId),
    [examsQuery.data, examId],
  )

  const [labelColumns, labelRows] = labelGrid.split('x').map(Number)

  const canPrint =
    kind === 'exam'
      ? Boolean(classId && selectedExam) && students.length > 0
      : Boolean(classId) && students.length > 0

  const buildHtml = () => {
    if (kind === 'exam' && selectedExam) {
      return buildExamCards({
        exam: selectedExam,
        students,
        school: schoolQuery.data,
        className: selectedClass?.name ?? '-',
        examDate: examDate ? examDate.format('DD/MM/YYYY') : null,
        room: room.trim() || null,
        session: session.trim() || null,
        paper: 'a4',
        perRow,
      })
    }
    return buildNameLabels({
      students,
      school: schoolQuery.data,
      className: selectedClass?.name ?? '-',
      columns: labelColumns,
      rows: labelRows,
    })
  }

  const handlePrint = () => {
    if (!canPrint) return
    const paper: DocPageSize = 'a4'
    const ok = printDocSheets({
      sheetsHtml: `<style>${docSheetCss(paper)}</style>${buildHtml()}`,
      paper,
      title: kind === 'exam' ? 'Kartu Ujian' : 'Label Nama',
    })
    if (!ok) {
      message.warning('Jendela cetak diblokir browser. Izinkan pop-up untuk situs ini.')
    }
  }

  const tabActions = useTabActions(
    active,
    <Button type="primary" icon={<PrinterOutlined />} disabled={!canPrint} onClick={handlePrint}>
      Cetak
    </Button>,
  )

  return (
    <div>
      {tabActions}

      <Card style={{ marginBottom: 16 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 12,
          }}
        >
          <Field label="Jenis cetak">
            <Segmented
              block
              value={kind}
              onChange={(value) => setKind(value as CardKind)}
              options={[
                { label: 'Kartu Ujian', value: 'exam' },
                { label: 'Label Nama', value: 'label' },
              ]}
            />
          </Field>
          <Field label="Kelas">
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Pilih kelas"
              style={{ width: '100%' }}
              value={classId}
              onChange={setClassId}
              loading={classesQuery.isPending}
              options={(classesQuery.data ?? []).map((row) => ({ value: row.id, label: row.name }))}
            />
          </Field>

          {kind === 'exam' ? (
            <>
              <Field label="Sesi ujian (sudah terbit)">
                <Select
                  showSearch
                  optionFilterProp="label"
                  placeholder="Pilih ujian"
                  style={{ width: '100%' }}
                  value={examId}
                  onChange={setExamId}
                  loading={examsQuery.isPending}
                  options={(examsQuery.data ?? []).map((exam) => ({
                    value: exam.id,
                    label: exam.class_subject?.subjects?.name
                      ? `${exam.class_subject.subjects.name} · ${exam.title}`
                      : exam.title,
                  }))}
                  notFoundContent={
                    examsQuery.isPending ? 'Memuat…' : 'Belum ada ujian yang diterbitkan'
                  }
                />
              </Field>
              <Field label="Tanggal ujian">
                <DatePicker
                  style={{ width: '100%' }}
                  format="DD/MM/YYYY"
                  value={examDate}
                  onChange={(value) => setExamDate(value ?? null)}
                />
              </Field>
              <Field label="Ruang">
                <Input value={room} onChange={(event) => setRoom(event.target.value)} maxLength={40} placeholder="Contoh: R-01" />
              </Field>
              <Field label="Sesi">
                <Input value={session} onChange={(event) => setSession(event.target.value)} maxLength={40} placeholder="Contoh: 07.30 - 09.00" />
              </Field>
              <Field label="Kartu per baris">
                <Segmented
                  block
                  value={perRow}
                  onChange={(value) => setPerRow(Number(value))}
                  options={[
                    { label: '2 kolom', value: 2 },
                    { label: '3 kolom', value: 3 },
                  ]}
                />
              </Field>
            </>
          ) : (
            <Field label="Susunan label per lembar">
              <Select
                style={{ width: '100%' }}
                value={labelGrid}
                onChange={setLabelGrid}
                options={[
                  { value: '2x4', label: '2 kolom × 4 baris (8 label)' },
                  { value: '2x5', label: '2 kolom × 5 baris (10 label)' },
                  { value: '3x6', label: '3 kolom × 6 baris (18 label)' },
                ]}
              />
            </Field>
          )}
        </div>
      </Card>

      <Card
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <IdcardOutlined aria-hidden="true" />
            Pratinjau
          </span>
        }
        extra={
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {students.length} santri
          </Typography.Text>
        }
      >
        {!classId ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Pilih kelas untuk melihat pratinjau" />
        ) : studentsQuery.isPending ? (
          <Typography.Text type="secondary">Memuat santri…</Typography.Text>
        ) : students.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada santri aktif pada kelas ini" />
        ) : kind === 'exam' && !selectedExam ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Pilih ujian untuk kartu ujian" />
        ) : (
          <DocPreview html={buildHtml()} paper="a4" />
        )}
      </Card>

      {kind === 'exam' && (
        <Alert
          type="warning"
          showIcon
          style={{ marginTop: 16 }}
          title="Token ujian tidak dicetak di kartu"
          description="Token hanya tersimpan sebagai hash dan diberikan pengawas saat ujian dimulai. Mencetaknya massal berarti menyimpan token terbuka."
        />
      )}
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
        {label}
      </Typography.Text>
      {children}
    </div>
  )
}
