import { describe, expect, it } from 'vitest'
import { countBySeverity, severityOf, sortWarnings } from './severity'
import type { StudentWarning } from './api'

const make = (id: string, name: string, risk: number): StudentWarning => ({
  student_id: id,
  student_name: name,
  class_name: 'VII A',
  dorm_name: null,
  total_points: 0,
  attendance_pct: 80,
  attendance_recorded: 20,
  risk_score: risk,
  reasons: ['Contoh'],
})

describe('severity', () => {
  it('memetakan skor ke tiga tingkat', () => {
    expect(severityOf(8)).toBe('high')
    expect(severityOf(6)).toBe('high')
    expect(severityOf(5)).toBe('medium')
    expect(severityOf(3)).toBe('medium')
    expect(severityOf(2)).toBe('low')
    expect(severityOf(0)).toBe('low')
  })

  it('mengurutkan skor tertinggi lalu nama', () => {
    const rows = [make('1', 'Budi', 3), make('2', 'Ani', 7), make('3', 'Citra', 3)]
    expect(sortWarnings(rows).map((r) => r.student_name)).toEqual(['Ani', 'Budi', 'Citra'])
  })

  it('tidak mengubah array asli saat mengurutkan', () => {
    const rows = [make('1', 'Budi', 3), make('2', 'Ani', 7)]
    sortWarnings(rows)
    expect(rows[0].student_name).toBe('Budi')
  })

  it('menghitung jumlah per tingkat', () => {
    const rows = [make('1', 'A', 9), make('2', 'B', 4), make('3', 'C', 1), make('4', 'D', 6)]
    expect(countBySeverity(rows)).toEqual({ high: 2, medium: 1, low: 1 })
  })

  it('mengembalikan nol untuk daftar kosong', () => {
    expect(countBySeverity([])).toEqual({ high: 0, medium: 0, low: 0 })
  })
})
