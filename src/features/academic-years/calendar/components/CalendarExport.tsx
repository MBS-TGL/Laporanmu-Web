import { useMemo } from 'react'
import {
  ExportModal as SharedExportModal,
  type ExportColumn,
  type ExportScope,
} from '../../../../shared/export/ExportModal'
import { formatYearDate } from '../../yearMeta'
import { CATEGORY_META, impactLabel } from '../calendarMeta'
import type { CalendarEvent } from '../types'

interface CalendarExportProps {
  open: boolean
  onClose: () => void
  filteredRows: CalendarEvent[]
  allRows: CalendarEvent[]
  periodName?: string
}

export function CalendarExport({ open, onClose, filteredRows, allRows, periodName }: CalendarExportProps) {
  const columns = useMemo<ExportColumn<CalendarEvent>[]>(
    () => [
      { key: 'date', header: 'Tanggal', value: (row) => row.start_date === row.end_date ? formatYearDate(row.start_date) : `${formatYearDate(row.start_date)} s.d. ${formatYearDate(row.end_date)}` },
      { key: 'title', header: 'Agenda', value: (row) => row.title },
      { key: 'category', header: 'Kategori', value: (row) => CATEGORY_META[row.category].label },
      { key: 'impact', header: 'Dampak ke Absensi & KBM', value: (row) => impactLabel(row.impact, row.category) },
      { key: 'target', header: 'Sasaran', value: (row) => (row.target_level === 'ALL' ? 'Semua' : `Khusus ${row.target_level}`) },
      { key: 'location', header: 'Lokasi', value: (row) => row.location ?? '' },
      { key: 'description', header: 'Keterangan', value: (row) => row.description ?? '' },
    ],
    [],
  )

  const scopes: ExportScope<CalendarEvent>[] = [
    {
      key: 'filtered',
      label: `Hasil filter (${filteredRows.length})`,
      description: 'Semua agenda yang cocok dengan filter dan pencarian saat ini.',
      count: filteredRows.length,
      getRows: async () => filteredRows,
    },
    {
      key: 'all',
      label: `Semua agenda periode (${allRows.length})`,
      count: allRows.length,
      getRows: async () => allRows,
    },
  ]

  return (
    <SharedExportModal<CalendarEvent>
      open={open}
      onClose={onClose}
      title="Ekspor Kalender Akademik"
      subtitle={periodName ? `Agenda periode ${periodName}` : 'Agenda kalender akademik'}
      filename="Kalender Akademik"
      sheetName="Kalender"
      columns={columns}
      scopes={scopes}
      defaultScopeKey="filtered"
      auditTable="academic_calendar_events"
    />
  )
}
