import { ExportModal as SharedExportModal, type ExportColumn, type ExportColumnPreset, type ExportScope } from '../../../shared/export/ExportModal'
import { fetchAllEmployees, fetchEmployeesByIds } from '../api'
import type { Employee, TeacherFilters } from '../types'
import { employeeCategoryLabel, EMPLOYEE_EMPLOYMENT_LABEL, EMPLOYEE_STATUS_LABEL, EMPLOYEE_TYPE_LABEL } from '../types'

/** Kolom ekspor — satu sumber untuk CSV & Excel agar kolomnya selalu sinkron */
const columns: ExportColumn<Employee>[] = [
  { header: 'Nama', value: (t) => t.name },
  { header: 'NBM', value: (t) => t.nbm ?? '' },
  { header: 'NIP', value: (t) => t.nip ?? '' },
  { header: 'NUPTK', value: (t) => t.nuptk ?? '' },
  { header: 'NIK', value: (t) => t.nik ?? '' },
  { header: 'Mapel', value: (t) => t.subject ?? '' },
  { header: 'Kategori Pegawai', value: (t) => (t.employee_category ? employeeCategoryLabel(undefined, t.employee_category) : '') },
  { header: 'Jenis', value: (t) => (t.type ? EMPLOYEE_TYPE_LABEL[t.type] : '') },
  { header: 'Status Pegawai', value: (t) => (t.employment_status ? EMPLOYEE_EMPLOYMENT_LABEL[t.employment_status] : '') },
  { header: 'Gender', value: (t) => (t.gender === 'L' ? 'Laki-laki' : t.gender === 'P' ? 'Perempuan' : '') },
  { header: 'Agama', value: (t) => t.religion ?? '' },
  { header: 'Status Pernikahan', value: (t) => t.marital_status ?? '' },
  { header: 'Status', value: (t) => EMPLOYEE_STATUS_LABEL[t.status] },
  { header: 'Telepon', value: (t) => t.phone ?? '' },
  { header: 'Email', value: (t) => t.email ?? '' },
  { header: 'Tempat Lahir', value: (t) => t.birth_place ?? '' },
  { header: 'Tanggal Lahir', value: (t) => t.birth_date ?? '' },
  { header: 'Bergabung', value: (t) => t.join_date ?? '' },
  { header: 'Jam Mengajar', value: (t) => t.teaching_hours ?? '' },
  { header: 'Pendidikan Terakhir', value: (t) => t.last_education ?? '' },
  { header: 'Jurusan', value: (t) => t.major ?? '' },
  { header: 'Tahun Lulus', value: (t) => t.graduation_year ?? '' },
  { header: 'Hari Kerja', value: (t) => (t.work_days ?? []).join(', ') },
  { header: 'Fingerspot', value: (t) => t.fingerspot_name ?? '' },
  { header: 'No. RFID', value: (t) => t.rfid_no ?? '' },
  { header: 'Alamat', value: (t) => t.address ?? '' },
  { header: 'Alamat KTP', value: (t) => t.ktp_address ?? '' },
  { header: 'Catatan', value: (t) => t.notes ?? '' },
]

/** Paket kolom siap-pakai — pola preset shared ExportModal */
const presets: ExportColumnPreset[] = [
  { key: 'kontak', label: 'Kontak', columnKeys: ['Nama', 'Telepon', 'Email', 'Alamat'] },
  {
    key: 'kepegawaian',
    label: 'Kepegawaian',
    columnKeys: ['Nama', 'NBM', 'Status', 'Kategori Pegawai', 'Jenis', 'Status Pegawai', 'Bergabung', 'Jam Mengajar'],
  },
  {
    key: 'pribadi',
    label: 'Pribadi',
    columnKeys: ['Nama', 'Gender', 'Tempat Lahir', 'Tanggal Lahir', 'NIK', 'NIP', 'NUPTK'],
  },
  {
    key: 'pendidikan',
    label: 'Pendidikan',
    columnKeys: ['Nama', 'Pendidikan Terakhir', 'Jurusan', 'Tahun Lulus'],
  },
]

type ExportScopeKey = 'filtered' | 'selected'

interface ExportModalProps {
  open: boolean
  onClose: () => void
  /** Filter aktif halaman — dipakai untuk lingkup "hasil filter" */
  filters: Omit<TeacherFilters, 'page' | 'pageSize'>
  selectedIds: string[]
  /** Lingkup yang dipilih saat modal dibuka (dari menu / bar massal) */
  defaultScope?: ExportScopeKey
  /** Perkiraan jumlah baris lingkup "hasil filter" */
  filteredCount: number
}

/** Ekspor guru — wrapper tipis di atas shared ExportModal. */
export function ExportModal({
  open,
  onClose,
  filters,
  selectedIds,
  defaultScope = 'filtered',
  filteredCount,
}: ExportModalProps) {
  const scopes: ExportScope<Employee>[] = [
    {
      key: 'filtered',
      label: `Hasil filter (${filteredCount})`,
      description: 'Semua guru yang cocok dengan pencarian & filter aktif saat ini.',
      count: filteredCount,
      getRows: () => fetchAllEmployees(filters),
    },
    {
      key: 'selected',
      label: `Terpilih (${selectedIds.length})`,
      disabled: selectedIds.length === 0,
      count: selectedIds.length,
      getRows: () => fetchEmployeesByIds(selectedIds),
    },
  ]

  return (
    <SharedExportModal<Employee>
      open={open}
      onClose={onClose}
      title="Ekspor Data Pegawai"
      filename="data-pegawai"
      sheetName="Pegawai"
      columns={columns}
      presets={presets}
      scopes={scopes}
      defaultScopeKey={defaultScope}
      auditTable="employees"
    />
  )
}
