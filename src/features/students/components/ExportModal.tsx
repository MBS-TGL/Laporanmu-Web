import {
  ExportModal as SharedExportModal,
  type ExportScope,
} from '../../../shared/export/ExportModal'
import { fetchAllStudents, fetchStudentsByIds } from '../api'
import { STUDENT_EXPORT_COLUMNS, STUDENT_EXPORT_PRESETS } from '../exportColumns'
import type { Student, StudentFilters } from '../types'

type ExportScopeKey = 'filtered' | 'selected'

interface ExportModalProps {
  open: boolean
  onClose: () => void
  /** Filter aktif halaman — dipakai untuk lingkup "hasil filter" */
  filters: Omit<StudentFilters, 'page' | 'pageSize'>
  selectedIds: string[]
  /** Lingkup yang dipilih saat modal dibuka (dari menu / bar massal) */
  defaultScope?: ExportScopeKey
  /** Perkiraan jumlah baris lingkup "hasil filter" */
  filteredCount: number
}

/** Ekspor siswa — wrapper tipis di atas shared ExportModal (pola ArchiveExport). */
export function ExportModal({
  open,
  onClose,
  filters,
  selectedIds,
  defaultScope = 'filtered',
  filteredCount,
}: ExportModalProps) {
  const scopes: ExportScope<Student>[] = [
    {
      key: 'filtered',
      label: `Hasil filter (${filteredCount})`,
      description: 'Semua santri yang cocok dengan pencarian & filter aktif saat ini.',
      count: filteredCount,
      getRows: () => fetchAllStudents(filters),
    },
    {
      key: 'selected',
      label: `Terpilih (${selectedIds.length})`,
      disabled: selectedIds.length === 0,
      count: selectedIds.length,
      getRows: () => fetchStudentsByIds(selectedIds),
    },
  ]

  return (
    <SharedExportModal<Student>
      open={open}
      onClose={onClose}
      title="Ekspor Data Santri"
      filename="Data Santri"
      sheetName="Santri"
      columns={STUDENT_EXPORT_COLUMNS}
      scopes={scopes}
      presets={STUDENT_EXPORT_PRESETS}
      defaultScopeKey={defaultScope}
      auditTable="students"
    />
  )
}
