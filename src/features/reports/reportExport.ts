import type { ExportCell } from '../../shared/export/download'
import type {
  AttendanceExportRow,
  ClassSummaryRow,
  PointExportRow,
  SppExportRow,
  TahfidzExportRow,
} from './types'

export function summaryTable(
  rows: ClassSummaryRow[],
  includeFinance: boolean,
): { headers: string[]; rows: ExportCell[][] } {
  const headers = [
    'Kelas',
    'Santri',
    'Hadir',
    'Sakit',
    'Izin',
    'Alpa',
    'Pulang',
    'Poin',
    ...(includeFinance ? ['SPP Tertagih', 'SPP Terbayar', 'Tunggakan'] : []),
    'Setoran Tahfidz',
    'Rapor Terisi',
    'Rapor Diharapkan',
  ]

  return {
    headers,
    rows: rows.map((row) => [
      row.class_name,
      row.student_count,
      row.hadir,
      row.sakit,
      row.izin,
      row.alpa,
      row.pulang,
      row.points_net,
      ...(includeFinance ? [row.spp_billed, row.spp_paid, row.spp_outstanding] : []),
      row.tahfidz_entries,
      row.reports_done,
      row.reports_expected,
    ]),
  }
}

export function attendanceTable(rows: AttendanceExportRow[]): {
  headers: string[]
  rows: ExportCell[][]
} {
  return {
    headers: ['Santri', 'Kelas', 'Hadir', 'Sakit', 'Izin', 'Alpa', 'Pulang'],
    rows: rows.map((row) => [
      row.student_name,
      row.class_name,
      row.hadir,
      row.sakit,
      row.izin,
      row.alpa,
      row.pulang,
    ]),
  }
}

export function pointTable(rows: PointExportRow[]): {
  headers: string[]
  rows: ExportCell[][]
} {
  return {
    headers: ['Santri', 'Kelas', 'Poin Bersih', 'Jumlah Catatan'],
    rows: rows.map((row) => [row.student_name, row.class_name, row.points_net, row.entries]),
  }
}

export function sppTable(rows: SppExportRow[]): {
  headers: string[]
  rows: ExportCell[][]
} {
  return {
    headers: ['Santri', 'Kelas', 'Tertagih', 'Terbayar', 'Tunggakan'],
    rows: rows.map((row) => [
      row.student_name,
      row.class_name,
      row.billed,
      row.paid,
      row.outstanding,
    ]),
  }
}

export function tahfidzTable(rows: TahfidzExportRow[]): {
  headers: string[]
  rows: ExportCell[][]
} {
  return {
    headers: ['Santri', 'Kelas', 'Jumlah Setoran'],
    rows: rows.map((row) => [row.student_name, row.class_name, row.entries]),
  }
}
