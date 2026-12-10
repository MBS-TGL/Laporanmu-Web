import { useMemo, useState } from 'react'
import { Alert, App, Button, Card, DatePicker, Empty, Input, Segmented, Select, Typography } from 'antd'
import { AuditOutlined, PrinterOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { useSchoolSettings } from '../../report-cards/hooks'
import { buildAttendanceSheet } from '../documents'
import { docSheetCss, printDocSheets } from '../../../shared/print/printDoc'
import type { DocPageSize } from '../../../shared/print/docPrint'
import { usePrintClasses, usePrintStudents } from '../api'
import { DocPreview } from '../components/DocPreview'

/** Daftar hadir kosong (diisi tangan) per kelas atau untuk kegiatan tertentu. */
export function AttendanceTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const classesQuery = usePrintClasses()
  const schoolQuery = useSchoolSettings()

  const [classId, setClassId] = useState<string | undefined>()
  const [activity, setActivity] = useState('')
  const [date, setDate] = useState<Dayjs>(dayjs())
  const [meetingColumns, setMeetingColumns] = useState(0)
  const [paper, setPaper] = useState<DocPageSize>('a4')

  const studentsQuery = usePrintStudents(classId)
  const selectedClass = useMemo(
    () => classesQuery.data?.find((row) => row.id === classId),
    [classesQuery.data, classId],
  )
  const students = studentsQuery.data ?? []
  const canPrint = Boolean(classId) && students.length > 0

  const sheetArgs = {
    className: selectedClass?.name ?? '-',
    students,
    school: schoolQuery.data,
    homeroomName: selectedClass?.homeroom_employee?.name ?? null,
    date: date.toDate(),
    activity: activity.trim() || undefined,
    meetingColumns,
    paper,
  }

  const handlePrint = () => {
    if (!canPrint) return
    const ok = printDocSheets({
      sheetsHtml: `<style>${docSheetCss(paper)}</style>${buildAttendanceSheet(sheetArgs)}`,
      paper,
      title: `Daftar Hadir ${selectedClass?.name ?? ''}`,
    })
    if (!ok) {
      message.warning('Jendela cetak diblokir browser. Izinkan pop-up untuk situs ini.')
    }
  }

  const tabActions = useTabActions(
    active,
    <Button type="primary" icon={<PrinterOutlined />} disabled={!canPrint} onClick={handlePrint}>
      Cetak Daftar Hadir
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
          <Field label="Tanggal kegiatan">
            <DatePicker
              style={{ width: '100%' }}
              format="DD/MM/YYYY"
              value={date}
              onChange={(value) => setDate(value ?? dayjs())}
            />
          </Field>
          <Field label="Nama kegiatan (opsional)">
            <Input
              value={activity}
              onChange={(event) => setActivity(event.target.value)}
              placeholder="Kosongkan untuk daftar hadir kelas"
              maxLength={90}
            />
          </Field>
          <Field label="Ukuran kertas">
            <Segmented
              block
              value={paper}
              onChange={(value) => setPaper(value as DocPageSize)}
              options={[
                { label: 'A4', value: 'a4' },
                { label: 'F4', value: 'f4' },
              ]}
            />
          </Field>
          <Field label="Kolom tanda tangan">
            <Select
              style={{ width: '100%' }}
              value={meetingColumns}
              onChange={setMeetingColumns}
              options={[
                { value: 0, label: 'Satu kolom lebar' },
                { value: 4, label: '4 pertemuan' },
                { value: 5, label: '5 pertemuan' },
                { value: 6, label: '6 pertemuan' },
              ]}
            />
          </Field>
        </div>
      </Card>

      <Card
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <AuditOutlined aria-hidden="true" />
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
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Belum ada santri aktif pada kelas ini"
          />
        ) : (
          <DocPreview html={buildAttendanceSheet(sheetArgs)} paper={paper} />
        )}
      </Card>

      <Alert
        type="info"
        showIcon
        style={{ marginTop: 16 }}
        title="Kolom tanda tangan sengaja kosong"
        description="Dokumen ini dicetak untuk diisi tangan saat kegiatan. Rekap kehadiran yang sudah tercatat ada di halaman Absensi."
      />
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
