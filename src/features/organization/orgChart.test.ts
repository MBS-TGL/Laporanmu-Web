import { describe, expect, it } from 'vitest'
import { buildChartLevels } from './orgChart'
import type { PositionAssignment, StaffPosition } from './types'

function position(over: Partial<StaffPosition>): StaffPosition {
  return {
    id: over.id ?? 'p',
    key: over.key ?? 'key',
    label: over.label ?? 'Jabatan',
    label_ar: null,
    description: over.description ?? null,
    group_key: over.group_key ?? 'leadership',
    sort_order: over.sort_order ?? 1,
    is_signing: over.is_signing ?? false,
    deleted_at: null,
  }
}

function assignment(over: Partial<PositionAssignment>): PositionAssignment {
  return {
    id: over.id ?? 'a',
    position_id: over.position_id ?? 'p',
    employee_id: over.employee_id ?? 'e',
    academic_year_id: 'y1',
    entity_id: null,
    started_at: '2026-07-01',
    ended_at: null,
    is_primary: over.is_primary ?? true,
    decree_no: null,
    note: null,
    deleted_at: null,
    employees: over.employees ?? { id: 'e', name: 'Nama', photo_url: null },
  }
}

describe('buildChartLevels', () => {
  it('memisahkan pimpinan puncak, pimpinan lain, dan staf', () => {
    const positions = [
      position({ id: 'p1', key: 'pengasuh', label: 'Pengasuh', sort_order: 2, is_signing: true }),
      position({
        id: 'p2',
        key: 'kepala_sekolah',
        label: 'Kepala Sekolah',
        sort_order: 1,
        is_signing: true,
      }),
      position({ id: 'p3', key: 'waka_kurikulum', label: 'Waka Kurikulum', sort_order: 3 }),
      position({
        id: 'p4',
        key: 'kepala_perpustakaan',
        label: 'Kepala Perpustakaan',
        description: 'Koleksi & layanan',
        group_key: 'academic',
        sort_order: 20,
      }),
    ]
    const levels = buildChartLevels(positions, [])

    expect(levels.top.map((node) => node.position.id)).toEqual(['p2', 'p1'])
    expect(levels.leadership.map((node) => node.position.id)).toEqual(['p3'])
    expect(levels.staff.map((node) => node.position.id)).toEqual(['p4'])
    expect(levels.top[0].trail).toBe('Jalur Pendidikan · Penanda tangan')
    expect(levels.top[1].trail).toBe('Jalur Kepesantrenan · Penanda tangan')
    expect(levels.staff[0].fallbackText).toBe('Koleksi & layanan')
  })

  it('memilih pemegang utama atas pemegang biasa', () => {
    const levels = buildChartLevels(
      [position({ id: 'p1', label: 'Kepala Sekolah', is_signing: true })],
      [
        assignment({
          id: 'a1',
          position_id: 'p1',
          is_primary: false,
          employees: { id: 'e1', name: 'Biasa', photo_url: null },
        }),
        assignment({
          id: 'a2',
          position_id: 'p1',
          is_primary: true,
          employees: { id: 'e2', name: 'Utama', photo_url: null },
        }),
      ],
    )
    expect(levels.top[0].holderName).toBe('Utama')
  })
})
