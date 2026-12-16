import { useMemo } from 'react'
import {
  ExportModal as SharedExportModal,
  type ExportColumn,
  type ExportScope,
} from '../../../shared/export/ExportModal'
import type { TimeSlot } from '../types'
import { durationMinutes, slotClock } from '../slotMeta'

type ExportScopeKey = 'filtered' | 'selected'

interface SlotExportProps {
  open: boolean
  onClose: () => void
  filteredRows: TimeSlot[]
  allSlots: TimeSlot[]
  selectedIds: string[]
  academicYearName?: string
  defaultScope?: ExportScopeKey
}

/** Ekspor slot jam, wrapper tipis di atas shared ExportModal. */
export function SlotExport({
  open,
  onClose,
  filteredRows,
  allSlots,
  selectedIds,
  academicYearName,
  defaultScope = 'filtered',
}: SlotExportProps) {
  const columns = useMemo<ExportColumn<TimeSlot>[]>(
    () => [
      { key: 'year', header: 'Tahun Ajaran', value: () => academicYearName ?? '' },
      { key: 'order', header: 'Urutan', value: (slot) => slot.sort_order },
      { key: 'name', header: 'Nama Slot', value: (slot) => slot.name },
      { key: 'start', header: 'Mulai', value: (slot) => slotClock(slot.start_time) },
      { key: 'end', header: 'Selesai', value: (slot) => slotClock(slot.end_time) },
      {
        key: 'duration',
        header: 'Durasi (menit)',
        value: (slot) => durationMinutes(slot.start_time, slot.end_time),
      },
      { key: 'kind', header: 'Jenis', value: (slot) => (slot.is_break ? 'Non-KBM' : 'KBM') },
    ],
    [academicYearName],
  )

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const scopes: ExportScope<TimeSlot>[] = [
    {
      key: 'filtered',
      label: `Hasil filter (${filteredRows.length})`,
      description: 'Semua slot yang cocok dengan pencarian dan filter saat ini.',
      count: filteredRows.length,
      getRows: async () => filteredRows,
    },
    {
      key: 'selected',
      label: `Terpilih (${selectedIds.length})`,
      disabled: selectedIds.length === 0,
      count: selectedIds.length,
      getRows: async () => allSlots.filter((slot) => selectedIdSet.has(slot.id)),
    },
  ]

  return (
    <SharedExportModal<TimeSlot>
      open={open}
      onClose={onClose}
      title="Ekspor Slot Jam"
      filename="Slot Jam"
      sheetName="Slot Jam"
      columns={columns}
      scopes={scopes}
      defaultScopeKey={defaultScope}
      auditTable="time_slots"
    />
  )
}
