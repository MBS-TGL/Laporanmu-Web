import type { ExportCell } from '../../shared/export/download'

export interface DapodikExportRow {
  registration_code: string
  nisn: string | null
  nik: string | null
  name: string
  gender: 'L' | 'P' | null
  birth_place: string | null
  birth_date: string | null
  religion: string | null
  address: string | null
  class_name: string | null
  kk_number: string | null
  guardian_name: string | null
  phone: string | null
}

export interface DapodikIssue {
  rowNumber: number
  name: string
  missing: string[]
}

const REQUIRED_FIELDS: { key: keyof DapodikExportRow; label: string }[] = [
  { key: 'nisn', label: 'NISN' },
  { key: 'nik', label: 'NIK' },
  { key: 'name', label: 'Nama' },
  { key: 'gender', label: 'Jenis Kelamin' },
  { key: 'birth_place', label: 'Tempat Lahir' },
  { key: 'birth_date', label: 'Tanggal Lahir' },
  { key: 'class_name', label: 'Nama Rombel' },
]

function filled(value: unknown): boolean {
  return value !== null && value !== undefined && String(value).trim() !== ''
}

export const DAPODIK_HEADERS = [
  'NISN',
  'NIK',
  'Nama',
  'Jenis Kelamin',
  'Tempat Lahir',
  'Tanggal Lahir',
  'Agama',
  'Alamat',
  'Nama Rombel',
  'Nama Wali',
  'Nomor Telepon Wali',
  'Nomor KK',
]

const GENDER_LABEL: Record<string, string> = { L: 'Laki-laki', P: 'Perempuan' }

export function dapodikTable(rows: DapodikExportRow[]): {
  headers: string[]
  rows: ExportCell[][]
} {
  return {
    headers: DAPODIK_HEADERS,
    rows: rows.map((row) => [
      row.nisn ?? '',
      row.nik ?? '',
      row.name,
      row.gender ? GENDER_LABEL[row.gender] ?? row.gender : '',
      row.birth_place ?? '',
      row.birth_date ?? '',
      row.religion ?? '',
      row.address ?? '',
      row.class_name ?? '',
      row.guardian_name ?? '',
      row.phone ?? '',
      row.kk_number ?? '',
    ]),
  }
}

/** Daftar baris yang belum memenuhi kolom wajib Dapodik/EMIS. */
export function validateDapodikRows(rows: DapodikExportRow[]): DapodikIssue[] {
  const issues: DapodikIssue[] = []
  rows.forEach((row, index) => {
    const missing: string[] = []
    for (const field of REQUIRED_FIELDS) {
      if (!filled(row[field.key])) missing.push(field.label)
    }
    if (filled(row.nisn) && !/^\d{10}$/.test(String(row.nisn).trim())) {
      missing.push('NISN harus 10 digit')
    }
    if (filled(row.nik) && !/^\d{16}$/.test(String(row.nik).trim())) {
      missing.push('NIK harus 16 digit')
    }
    if (missing.length > 0) {
      issues.push({ rowNumber: index + 1, name: row.name, missing })
    }
  })
  return issues
}
