import type { ExportColumn, ExportColumnPreset } from '../../shared/export/ExportModal'
import { GENDER_LABEL, STUDENT_STATUS_META } from './status'
import type { Student } from './types'

/** Kolom ekspor santri — satu sumber untuk CSV, Excel, dan PDF. */
export const STUDENT_EXPORT_COLUMNS: ExportColumn<Student>[] = [
  { key: 'name', header: 'Nama', value: (s) => s.name },
  { key: 'reg_code', header: 'Kode Registrasi', value: (s) => s.registration_code },
  { key: 'nisn', header: 'NISN', value: (s) => s.nisn ?? '' },
  { key: 'nis', header: 'NIS', value: (s) => s.nis ?? '' },
  { key: 'gender', header: 'Gender', value: (s) => (s.gender ? GENDER_LABEL[s.gender] : '') },
  {
    key: 'status',
    header: 'Status',
    value: (s) => STUDENT_STATUS_META[s.status]?.label ?? s.status,
  },
  { key: 'class', header: 'Kelas', value: (s) => s.classes?.name ?? '' },
  { key: 'dorm', header: 'Asrama', value: (s) => s.dorms?.name ?? '' },
  { key: 'points', header: 'Poin', value: (s) => s.total_points },
  { key: 'phone', header: 'Telepon', value: (s) => s.phone ?? '' },
  { key: 'guardian', header: 'Wali', value: (s) => s.guardian_name ?? '' },
]

/** Paket kolom — satu klik memilih subset. */
export const STUDENT_EXPORT_PRESETS: ExportColumnPreset[] = [
  { key: 'all', label: 'Data lengkap', columnKeys: STUDENT_EXPORT_COLUMNS.map((c) => c.key!) },
  { key: 'contact', label: 'Kontak & Wali', columnKeys: ['name', 'reg_code', 'phone', 'guardian'] },
  {
    key: 'academic',
    label: 'Akademik',
    columnKeys: ['name', 'class', 'dorm', 'status', 'points'],
  },
]
