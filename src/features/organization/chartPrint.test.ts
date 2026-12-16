import { describe, expect, it } from 'vitest'
import { buildOrgChartHtml } from './chartPrint'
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

const positions = [
  position({
    id: 'p1',
    key: 'kepala_sekolah',
    label: 'Kepala Sekolah',
    is_signing: true,
  }),
  position({
    id: 'p2',
    key: 'pengasuh',
    label: 'Pengasuh',
    sort_order: 2,
    is_signing: true,
  }),
  position({
    id: 'p3',
    key: 'waka_kurikulum',
    label: 'Waka Kurikulum',
    sort_order: 3,
  }),
  position({
    id: 'p4',
    key: 'guru_bk',
    label: 'Guru BK',
    description: 'Pendampingan santri',
    group_key: 'support',
    sort_order: 10,
  }),
]

const assignments = [
  assignment({
    id: 'a1',
    position_id: 'p1',
    employees: { id: 'e1', name: 'Khoirul Anwar, S.Pd.', photo_url: null },
  }),
  assignment({
    id: 'a2',
    position_id: 'p2',
    employees: { id: 'e2', name: 'Ir. H. M. Ali Maksum', photo_url: null },
  }),
]

describe('buildOrgChartHtml', () => {
  it('merender bagan cetak dengan konektor hierarki dan kartu terposisi', () => {
    const html = buildOrgChartHtml({
      positions,
      assignments,
      periodLabel: '2026/2027 Ganjil',
    })
    expect(html).toContain('Tahun ajaran 2026/2027 Ganjil')
    expect(html).toContain('Khoirul Anwar, S.Pd.')
    expect(html).toContain('Ir. H. M. Ali Maksum')
    expect(html).toContain('Pendampingan santri')
    expect(html).toContain('<svg class="lines"')
    expect(html).toContain('<line ')
    expect((html.match(/class="card/g) ?? []).length).toBe(4)
    expect((html.match(/class="card top"/g) ?? []).length).toBe(2)
    expect(html).toContain('.chart { position: relative;')
    expect(html).toContain('class="chart-frame"')
  })

  it('meloloskan karakter HTML di nama pemegang', () => {
    const html = buildOrgChartHtml({
      positions: [positions[0]],
      assignments: [
        assignment({
          position_id: 'p1',
          employees: { id: 'e1', name: 'A & <B>', photo_url: null },
        }),
      ],
    })
    expect(html).toContain('A &amp; &lt;B&gt;')
    expect(html).not.toContain('A & <B>')
  })

  it('menampilkan pesan saat belum ada jabatan', () => {
    const html = buildOrgChartHtml({ positions: [], assignments: [] })
    expect(html).toContain('Belum ada jabatan untuk ditampilkan pada bagan.')
    expect(html).not.toContain('<svg class="lines"')
  })
})
