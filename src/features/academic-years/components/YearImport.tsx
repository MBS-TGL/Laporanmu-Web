import { useMemo } from 'react'
import { ImportWizard } from '../../../shared/import/ImportWizard'
import { useImportAcademicYears } from '../hooks'
import {
  YEAR_IMPORT_HEADERS,
  getYearImportMessage,
  getYearImportStatus,
  parseYearTable,
  type YearImportRow,
} from '../yearImportParse'
import type { AcademicYear } from '../types'
import { semesterLabel } from '../yearMeta'

const IMPORT_COLUMNS = [
  { key: 'name', header: 'Nama Periode', width: 150 },
  { key: 'semester', header: 'Semester', width: 90 },
  { key: 'start', header: 'Mulai', width: 100 },
  { key: 'end', header: 'Selesai', width: 100 },
  { key: 'curriculum', header: 'Kurikulum', width: 100 },
  { key: 'description', header: 'Deskripsi', width: 180 },
]

interface YearImportProps {
  open: boolean
  onClose: () => void
  existingYears: AcademicYear[]
}

/** Impor tahun ajaran dari Excel/CSV (ImportWizard, SKILLS.md Skill 3). */
export function YearImport({ open, onClose, existingYears }: YearImportProps) {
  const importYears = useImportAcademicYears()

  const existingNames = useMemo(
    () => new Set(existingYears.map((year) => year.name.trim().toLowerCase())),
    [existingYears],
  )

  return (
    <ImportWizard<YearImportRow>
      open={open}
      onClose={onClose}
      title="Impor Tahun Ajaran"
      subtitle="Unggah daftar periode dalam satu batch"
      entityLabel="periode"
      columns={IMPORT_COLUMNS}
      template={{
        filename: 'Template Impor Tahun Ajaran',
        headers: YEAR_IMPORT_HEADERS,
        exampleRows: [
          ['2027/2028 Ganjil', 'Ganjil', '2027-07-12', '2027-12-18', 'Merdeka', ''],
          ['2027/2028 Genap', 'Genap', '2028-01-03', '2028-06-17', 'Merdeka', ''],
        ],
      }}
      formatHint={
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          <li>Kolom wajib: <b>Nama Periode</b>, <b>Semester</b>, <b>Tanggal Mulai</b>, dan <b>Tanggal Selesai</b>.</li>
          <li>Semester menerima Ganjil/Genap (Odd/Even juga dipahami).</li>
          <li>Tanggal menerima format YYYY-MM-DD atau DD/MM/YYYY.</li>
          <li>Nama periode yang sudah ada atau muncul dua kali ditandai duplikat dan dilewati.</li>
          <li>Periode hasil impor tidak langsung aktif; aktifkan manual setelah impor.</li>
        </ul>
      }
      parse={(table) => parseYearTable(table, { existingNames })}
      getRowStatus={getYearImportStatus}
      getRowMessage={getYearImportMessage}
      previewCells={(row) => [
        row.name,
        row.semester ? semesterLabel(row.semester) : row.semesterText,
        row.startDate,
        row.endDate,
        row.curriculum,
        row.description,
      ]}
      onSubmit={async (ready, ctx) => {
        const chunks = ctx.chunk(
          ready.map((row) => ({
            name: row.name,
            semester: row.semester as 'Odd' | 'Even',
            start_date: row.startDate,
            end_date: row.endDate,
            curriculum: row.curriculum || null,
            description: row.description || null,
          })),
          100,
        )
        let inserted = 0
        const failed: { label: string; error: string }[] = []
        for (let i = 0; i < chunks.length; i++) {
          try {
            inserted += await importYears.mutateAsync(chunks[i])
          } catch (err) {
            failed.push({ label: `Baris ${i * 100 + 1}+`, error: (err as Error).message })
          }
          ctx.onProgress(Math.min((i + 1) * 100, ready.length), ready.length)
        }
        return { inserted, failed: failed.length > 0 ? failed : undefined }
      }}
    />
  )
}
