import { useMemo } from 'react'
import { ExportModal as SharedExportModal, type ExportColumn, type ExportScope } from '../../../shared/export/ExportModal'
import type { ClassProgram } from '../types'

type ExportScopeKey = 'filtered' | 'selected'

interface ProgramExportProps {
  open: boolean
  onClose: () => void
  /** Baris hasil filter tab Program — satu sumber kebenaran dengan tabel */
  filteredRows: ClassProgram[]
  /** Seluruh program aktif (cache query) untuk lingkup "terpilih" */
  allPrograms: ClassProgram[]
  selectedIds: string[]
  defaultScope?: ExportScopeKey
}

/** Ekspor program kelas khusus — wrapper tipis di atas shared ExportModal. */
export function ProgramExport({
  open,
  onClose,
  filteredRows,
  allPrograms,
  selectedIds,
  defaultScope = 'filtered',
}: ProgramExportProps) {
  const columns: ExportColumn<ClassProgram>[] = useMemo(
    () => [
      { header: 'Nama Program', value: (p) => p.name },
      { header: 'Kode', value: (p) => p.code },
      { header: 'Tingkat', value: (p) => p.level },
      { header: 'Status', value: (p) => (p.is_active ? 'Aktif' : 'Nonaktif') },
      { header: 'Deskripsi', value: (p) => p.description },
    ],
    [],
  )

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const scopes: ExportScope<ClassProgram>[] = [
    {
      key: 'filtered',
      label: `Hasil filter (${filteredRows.length})`,
      description: 'Semua program yang cocok dengan pencarian, status, dan urutan saat ini.',
      count: filteredRows.length,
      getRows: async () => filteredRows,
    },
    {
      key: 'selected',
      label: `Terpilih (${selectedIds.length})`,
      disabled: selectedIds.length === 0,
      count: selectedIds.length,
      getRows: async () => allPrograms.filter((p) => selectedIdSet.has(p.id)),
    },
  ]

  return (
    <SharedExportModal<ClassProgram>
      open={open}
      onClose={onClose}
      title="Export Data Program Kelas"
      filename="data-program-kelas"
      sheetName="Program"
      columns={columns}
      scopes={scopes}
      defaultScopeKey={defaultScope}
      auditTable="programs"
    />
  )
}
