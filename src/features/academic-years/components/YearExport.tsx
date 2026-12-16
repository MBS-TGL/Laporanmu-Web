import { useMemo } from 'react'
import {
  ExportModal as SharedExportModal,
  type ExportColumn,
  type ExportScope,
} from '../../../shared/export/ExportModal'
import type { AcademicYear } from '../types'
import { formatDateDmy, semesterLabel } from '../yearMeta'

type ExportScopeKey = 'filtered' | 'selected'

interface YearExportProps {
  open: boolean
  onClose: () => void
  filteredRows: AcademicYear[]
  allYears: AcademicYear[]
  selectedIds: string[]
  defaultScope?: ExportScopeKey
}

/** Ekspor tahun ajaran, wrapper tipis di atas shared ExportModal. */
export function YearExport({
  open,
  onClose,
  filteredRows,
  allYears,
  selectedIds,
  defaultScope = 'filtered',
}: YearExportProps) {
  const columns: ExportColumn<AcademicYear>[] = useMemo(
    () => [
      { key: 'name', header: 'Nama Periode', value: (year) => year.name },
      { key: 'semester', header: 'Semester', value: (year) => semesterLabel(year.semester) },
      { key: 'start', header: 'Tanggal Mulai', value: (year) => formatDateDmy(year.start_date) },
      { key: 'end', header: 'Tanggal Selesai', value: (year) => formatDateDmy(year.end_date) },
      { key: 'curriculum', header: 'Kurikulum', value: (year) => year.curriculum ?? '' },
      { key: 'active', header: 'Aktif', value: (year) => (year.is_active ? 'Ya' : 'Tidak') },
      { key: 'locked', header: 'Terkunci', value: (year) => (year.is_locked ? 'Ya' : 'Tidak') },
      { key: 'description', header: 'Deskripsi', value: (year) => year.description ?? '' },
      { key: 'notes', header: 'Catatan', value: (year) => year.notes ?? '' },
    ],
    [],
  )

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const scopes: ExportScope<AcademicYear>[] = [
    {
      key: 'filtered',
      label: `Hasil filter (${filteredRows.length})`,
      description: 'Semua periode yang cocok dengan pencarian dan filter saat ini.',
      count: filteredRows.length,
      getRows: async () => filteredRows,
    },
    {
      key: 'selected',
      label: `Terpilih (${selectedIds.length})`,
      disabled: selectedIds.length === 0,
      count: selectedIds.length,
      getRows: async () => allYears.filter((year) => selectedIdSet.has(year.id)),
    },
  ]

  return (
    <SharedExportModal<AcademicYear>
      open={open}
      onClose={onClose}
      title="Ekspor Data Tahun Ajaran"
      filename="Data Tahun Ajaran"
      sheetName="Tahun Ajaran"
      columns={columns}
      scopes={scopes}
      defaultScopeKey={defaultScope}
      auditTable="academic_years"
    />
  )
}
