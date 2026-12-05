import { describe, expect, it } from 'vitest'
import { attendanceTable, summaryTable } from './reportExport'
import type { AttendanceExportRow, ClassSummaryRow } from './types'

const summary: ClassSummaryRow = {
  class_id: 'c1',
  class_name: 'VII A',
  student_count: 20,
  hadir: 18,
  sakit: 1,
  izin: 1,
  alpa: 0,
  pulang: 0,
  points_net: 12,
  spp_billed: 1_000_000,
  spp_paid: 750_000,
  spp_outstanding: 250_000,
  tahfidz_entries: 30,
  reports_done: 15,
  reports_expected: 20,
}

describe('reportExport', () => {
  it('menyertakan kolom keuangan saat diminta', () => {
    const table = summaryTable([summary], true)
    expect(table.headers).toContain('SPP Tertagih')
    expect(table.rows[0]).toContain(250_000)
  })

  it('menghilangkan kolom keuangan saat modul tidak diakses', () => {
    const table = summaryTable([summary], false)
    expect(table.headers).not.toContain('SPP Tertagih')
    expect(table.rows[0]).toHaveLength(table.headers.length)
  })

  it('memetakan absensi per santri', () => {
    const row: AttendanceExportRow = {
      student_name: 'Ahmad',
      class_name: 'VII A',
      hadir: 10,
      sakit: 1,
      izin: 0,
      alpa: 2,
      pulang: 0,
    }
    const table = attendanceTable([row])
    expect(table.rows[0]).toEqual(['Ahmad', 'VII A', 10, 1, 0, 2, 0])
  })
})
