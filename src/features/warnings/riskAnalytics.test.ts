import { describe, expect, it } from 'vitest'
import type { StudentWarning } from './api'
import {
  categorizeReason,
  countReasonCategories,
  topGroups,
} from './riskAnalytics'

const row = (overrides: Partial<StudentWarning> = {}): StudentWarning => ({
  student_id: 's1',
  student_name: 'Ahmad',
  class_name: '7A',
  dorm_name: 'Asrama A',
  total_points: 0,
  attendance_pct: 80,
  attendance_recorded: 10,
  risk_score: 3,
  reasons: [],
  ...overrides,
})

describe('categorizeReason', () => {
  it('mengenali kelima kategori alasan', () => {
    expect(categorizeReason('Kehadiran 80% (batas 85%)')).toBe('attendance')
    expect(categorizeReason('Poin -25 (batas -20)')).toBe('points')
    expect(categorizeReason('-5 poin pelanggaran dalam 30 hari')).toBe('points')
    expect(categorizeReason('Rata-rata nilai 60 dari 4 nilai (batas 65)')).toBe('grades')
    expect(categorizeReason('4 kunjungan kesehatan')).toBe('health')
    expect(categorizeReason('2 izin keluar lewat tenggat')).toBe('permits')
  })

  it('mengembalikan null untuk teks yang tidak dikenal', () => {
    expect(categorizeReason('Catatan lain')).toBeNull()
  })
})

describe('countReasonCategories', () => {
  it('menghitung santri sekali per kategori', () => {
    const counts = countReasonCategories([
      row({ reasons: ['Kehadiran 70%', 'Poin -30', 'Rata-rata nilai 50'] }),
      row({
        student_id: 's2',
        reasons: ['Kehadiran 60%', '4 kunjungan kesehatan'],
      }),
    ])
    expect(counts.attendance).toBe(2)
    expect(counts.points).toBe(1)
    expect(counts.grades).toBe(1)
    expect(counts.health).toBe(1)
    expect(counts.permits).toBe(0)
  })
})

describe('topGroups', () => {
  it('mengurutkan kelompok dengan santri terbanyak', () => {
    const rows = [
      row({ class_name: '7A', risk_score: 6 }),
      row({ class_name: '7A', risk_score: 4 }),
      row({ class_name: '8B', risk_score: 3 }),
      row({ class_name: null, risk_score: 9 }),
    ]
    const groups = topGroups(rows, 'class_name')
    expect(groups[0]).toEqual({ label: '7A', students: 2, avgScore: 5 })
    expect(groups[1].label).toBe('Tanpa data')
    expect(groups[2].label).toBe('8B')
  })
})
