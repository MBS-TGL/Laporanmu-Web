import { useMemo } from 'react'
import {
  ExportModal as SharedExportModal,
  type ExportColumn,
  type ExportScope,
} from '../../../../shared/export/ExportModal'
import type { Room } from '../types'

type ExportScopeKey = 'filtered' | 'selected'

interface RoomExportProps {
  open: boolean
  onClose: () => void
  filteredRows: Room[]
  allRooms: Room[]
  selectedIds: string[]
  defaultScope?: ExportScopeKey
}

/** Ekspor ruang KBM, wrapper tipis di atas shared ExportModal. */
export function RoomExport({
  open,
  onClose,
  filteredRows,
  allRooms,
  selectedIds,
  defaultScope = 'filtered',
}: RoomExportProps) {
  const columns = useMemo<ExportColumn<Room>[]>(
    () => [
      { key: 'name', header: 'Nama Ruang', value: (room) => room.name },
      { key: 'code', header: 'Kode', value: (room) => room.code ?? '' },
      { key: 'capacity', header: 'Kapasitas', value: (room) => room.capacity ?? '' },
      { key: 'notes', header: 'Keterangan', value: (room) => room.notes ?? '' },
      { key: 'status', header: 'Status', value: (room) => (room.is_active ? 'Aktif' : 'Nonaktif') },
    ],
    [],
  )

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const scopes: ExportScope<Room>[] = [
    {
      key: 'filtered',
      label: `Hasil filter (${filteredRows.length})`,
      description: 'Semua ruang yang cocok dengan pencarian dan filter saat ini.',
      count: filteredRows.length,
      getRows: async () => filteredRows,
    },
    {
      key: 'selected',
      label: `Terpilih (${selectedIds.length})`,
      disabled: selectedIds.length === 0,
      count: selectedIds.length,
      getRows: async () => allRooms.filter((room) => selectedIdSet.has(room.id)),
    },
  ]

  return (
    <SharedExportModal<Room>
      open={open}
      onClose={onClose}
      title="Ekspor Data Ruang"
      filename="Data Ruang"
      sheetName="Ruang"
      columns={columns}
      scopes={scopes}
      defaultScopeKey={defaultScope}
      auditTable="rooms"
    />
  )
}
