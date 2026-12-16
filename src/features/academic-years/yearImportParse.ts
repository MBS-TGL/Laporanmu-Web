import type { ImportRowStatus } from '../../shared/import/ImportWizard'
import type { Semester } from './types'
import { normalizeSemester } from './yearMeta'

export interface YearImportRow {
  name: string
  semester: Semester | null
  semesterText: string
  startDate: string
  endDate: string
  curriculum: string
  description: string
  duplicate: boolean
  errors: string[]
}

export const YEAR_IMPORT_HEADERS = [
  'Nama Periode',
  'Semester',
  'Tanggal Mulai',
  'Tanggal Selesai',
  'Kurikulum',
  'Deskripsi',
]

const norm = (value: string) => value.trim().toLowerCase()

/** Terima YYYY-MM-DD, DD-MM-YYYY, atau DD/MM/YYYY. Kembalikan YYYY-MM-DD. */
export function parseYearDate(raw: string): string | null {
  const value = raw.trim()
  if (!value) return null

  let year: number
  let month: number
  let day: number
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value)
  if (iso) {
    year = Number(iso[1])
    month = Number(iso[2])
    day = Number(iso[3])
  } else {
    const local = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(value)
    if (!local) return null
    day = Number(local[1])
    month = Number(local[2])
    year = Number(local[3])
  }

  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function normalizeCurriculum(raw: string): string {
  const value = raw.trim()
  if (!value) return ''
  const key = value.toLowerCase()
  if (key.includes('merdeka')) return 'Merdeka'
  if (key === 'k13' || key.includes('k-13')) return 'K-13'
  return value
}

/** Parser murni tabel string menjadi baris impor tahun ajaran. */
export function parseYearTable(
  table: string[][],
  opts: { existingNames: Set<string> },
): YearImportRow[] {
  if (table.length === 0) return []
  const headers = table[0].map(norm)
  const col = (...names: string[]) => headers.findIndex((h) => names.some((n) => h === norm(n)))

  const iName = col('nama periode', 'nama', 'nama tahun ajaran', 'tahun ajaran', 'tahun akademik')
  const iSemester = col('semester', 'smt')
  const iStart = col('tanggal mulai', 'mulai', 'start date', 'tgl mulai')
  const iEnd = col('tanggal selesai', 'selesai', 'end date', 'tgl selesai')
  const iCurriculum = col('kurikulum', 'curriculum')
  const iDescription = col('deskripsi', 'description', 'keterangan')

  if (iName === -1) {
    throw new Error('Kolom "Nama Periode" tidak ditemukan di baris pertama file')
  }

  const seen = new Set<string>()

  return table
    .slice(1)
    .filter((row) => row.some((cell) => (cell ?? '').toString().trim() !== ''))
    .map((raw) => {
      const cell = (index: number) =>
        index >= 0 ? (raw[index] ?? '').toString().trim() : ''
      const name = cell(iName)
      const semesterText = cell(iSemester)
      const semester = normalizeSemester(semesterText)
      const startRaw = cell(iStart)
      const endRaw = cell(iEnd)
      const startDate = parseYearDate(startRaw) ?? ''
      const endDate = parseYearDate(endRaw) ?? ''
      const curriculum = normalizeCurriculum(cell(iCurriculum))
      const description = cell(iDescription)

      const errors: string[] = []
      if (!name) errors.push('Nama periode wajib diisi')
      if (!semesterText) errors.push('Semester wajib diisi (Ganjil/Genap)')
      else if (!semester) errors.push(`Semester "${semesterText}" tidak dikenal (pakai Ganjil/Genap)`)
      if (!startRaw) errors.push('Tanggal mulai wajib diisi')
      else if (!startDate) errors.push('Tanggal mulai tidak valid')
      if (!endRaw) errors.push('Tanggal selesai wajib diisi')
      else if (!endDate) errors.push('Tanggal selesai tidak valid')
      if (startDate && endDate && startDate >= endDate) {
        errors.push('Tanggal selesai harus setelah tanggal mulai')
      }

      const key = norm(name)
      const duplicate = Boolean(name) && (seen.has(key) || opts.existingNames.has(key))
      if (key) seen.add(key)

      return {
        name,
        semester,
        semesterText,
        startDate,
        endDate,
        curriculum,
        description,
        duplicate,
        errors,
      }
    })
}

export function getYearImportStatus(row: YearImportRow): ImportRowStatus {
  if (row.errors.length > 0) return 'error'
  if (row.duplicate) return 'duplikat'
  return 'siap'
}

export function getYearImportMessage(row: YearImportRow): string | undefined {
  if (row.errors.length > 0) return row.errors.join(' · ')
  if (row.duplicate) return 'Nama periode sudah ada atau muncul lebih dari sekali'
  return undefined
}
