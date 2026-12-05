import { describe, expect, it } from 'vitest'
import { criticalCount, groupIntegrityIssues, integrityScore } from './integrityGroups'
import type { IntegrityIssue } from './types'

function issue(id: string, count: number, fixable = false): IntegrityIssue {
  return { id, label: id, detail: `detail ${id}`, count, fixable }
}

describe('groupIntegrityIssues', () => {
  it('menggabungkan dua pemeriksaan relasi menjadi satu baris', () => {
    const groups = groupIntegrityIssues([
      issue('refs_dead_class', 2, true),
      issue('refs_dead_dorm', 1, true),
    ])
    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({
      id: 'refs_dead_links',
      label: 'Relasi Kelas & Asrama Santri',
      count: 3,
      fixable: true,
      parts: 2,
    })
  })

  it('mempertahankan pemeriksaan lain apa adanya', () => {
    const groups = groupIntegrityIssues([issue('students_no_nis', 121)])
    expect(groups[0]).toMatchObject({ id: 'students_no_nis', parts: 1, count: 121 })
  })

  it('menaruh baris bermasalah di atas, yang bisa diperbaiki lebih dulu', () => {
    const groups = groupIntegrityIssues([
      issue('dorms_over_capacity', 0),
      issue('students_no_nis', 121),
      issue('classes_no_homeroom', 10),
      issue('refs_dead_class', 3, true),
    ])
    expect(groups.map((g) => g.id)).toEqual([
      'refs_dead_links',
      'students_no_nis',
      'classes_no_homeroom',
      'dorms_over_capacity',
    ])
  })

  it('mempertahankan urutan asli untuk baris yang bersih', () => {
    const groups = groupIntegrityIssues([
      issue('years_active_conflict', 0),
      issue('dorms_over_capacity', 0),
      issue('students_no_nis', 5),
    ])
    expect(groups.map((g) => g.id)).toEqual([
      'students_no_nis',
      'years_active_conflict',
      'dorms_over_capacity',
    ])
  })
})

describe('integrityScore', () => {
  it('menghitung dari jumlah grup, bukan jumlah RPC mentah', () => {
    // Dua pemeriksaan relasi yang bersih tetap satu baris, jadi 1 dari 3 lolos.
    const groups = groupIntegrityIssues([
      issue('refs_dead_class', 0, true),
      issue('refs_dead_dorm', 0, true),
      issue('students_no_nis', 4),
      issue('classes_no_homeroom', 0),
    ])
    expect(groups).toHaveLength(3)
    expect(integrityScore(groups)).toBe(67)
  })

  it('mengembalikan 100 bila tidak ada pemeriksaan', () => {
    expect(integrityScore([])).toBe(100)
  })
})

describe('criticalCount', () => {
  it('hanya menghitung temuan tanpa perbaikan otomatis', () => {
    const groups = groupIntegrityIssues([
      issue('refs_dead_class', 5, true),
      issue('students_no_nis', 121),
      issue('classes_no_homeroom', 0),
    ])
    expect(criticalCount(groups)).toBe(1)
  })
})
