import { describe, expect, it } from 'vitest'
import { buildTasks } from './taskRegistry'
import type { TaskSnapshot } from './types'

const emptySnapshot: TaskSnapshot = {
  spp: { outstanding: 0, arrears_count: 0 },
  ppdb: {},
  reports: { classes_missing: 0, classes_partial: 0, month: 11, year: 2026 },
  attendance: { classes_missing_today: 0, students_absent_today: 0 },
  library: { overdue: 0, active: 0 },
  counseling: { urgent: 0 },
  students: { no_class: 0, no_phone: 0 },
  classes: { no_homeroom: 0 },
  academic_years: { active_count: 1 },
}

const ctx = { flags: {}, can: () => true }

describe('buildTasks', () => {
  it('tidak menghasilkan item saat semua data bersih', () => {
    expect(buildTasks(emptySnapshot, ctx)).toEqual([])
  })

  it('menandai tahun ajaran aktif yang belum diatur sebagai kritis', () => {
    const tasks = buildTasks(
      { ...emptySnapshot, academic_years: { active_count: 0 } },
      ctx,
    )
    expect(tasks).toHaveLength(1)
    expect(tasks[0].key).toBe('academic-year-missing')
    expect(tasks[0].severity).toBe('error')
  })

  it('menghitung PPDB dari tahap terdaftar dan seleksi', () => {
    const tasks = buildTasks(
      { ...emptySnapshot, ppdb: { registered: 2, selection: 3, accepted: 5 } },
      ctx,
    )
    expect(tasks[0].key).toBe('ppdb-pending')
    expect(tasks[0].count).toBe(5)
  })

  it('menyembunyikan item saat flag modul mati', () => {
    const tasks = buildTasks(
      { ...emptySnapshot, spp: { outstanding: 100000, arrears_count: 4 } },
      { flags: { 'module.finance_spp': false }, can: () => true },
    )
    expect(tasks).toEqual([])
  })

  it('menyembunyikan item saat permission tidak dimiliki', () => {
    const tasks = buildTasks(
      { ...emptySnapshot, spp: { outstanding: 100000, arrears_count: 4 } },
      { flags: {}, can: (perm) => perm !== 'finance:read' },
    )
    expect(tasks).toEqual([])
  })

  it('mengurutkan kritis sebelum peringatan dan info', () => {
    const tasks = buildTasks(
      {
        ...emptySnapshot,
        academic_years: { active_count: 0 },
        reports: { classes_missing: 1, classes_partial: 0, month: 11, year: 2026 },
      },
      ctx,
    )
    expect(tasks.map((task) => task.severity)).toEqual(['error', 'warning'])
  })
})
