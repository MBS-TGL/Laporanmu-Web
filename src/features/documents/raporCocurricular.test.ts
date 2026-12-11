import { describe, expect, it } from 'vitest'
import type { CocurricularDim, CocurricularScoreRow } from './api'
import { buildRaporCocurricularRows } from './raporCocurricular'

function dim(id: string, code: string, name: string): CocurricularDim {
  return {
    id,
    code,
    name,
    description: '',
    is_active: true,
    sort_order: 0,
    deleted_at: null,
  }
}

function score(overrides: Partial<CocurricularScoreRow>): CocurricularScoreRow {
  return {
    id: 'score-1',
    student_id: 'student-1',
    dim_id: 'dim-1',
    academic_year_id: 'year-1',
    semester: 'Odd',
    predicate: 'Baik',
    description: null,
    ...overrides,
  }
}

const dims = [
  dim('dim-1', 'komunikasi', 'Komunikasi'),
  dim('dim-2', 'keimanan', 'Keimanan'),
  dim('dim-3', 'kreativitas', 'Kreativitas'),
]

describe('buildRaporCocurricularRows', () => {
  it('memakai nilai semester dan mengabaikan pertemuan bila keduanya ada', () => {
    const rows = buildRaporCocurricularRows(
      dims,
      [score({ dim_id: 'dim-1', predicate: 'Sangat Baik', description: 'Ringkasan semester' })],
      [score({ dim_id: 'dim-1', predicate: 'Cukup', description: 'Pertemuan lama', meeting_date: '2026-02-01' })],
    )

    expect(rows).toEqual([
      {
        code: 'komunikasi',
        name: 'Komunikasi',
        predicate: 'Sangat Baik',
        description: 'Ringkasan semester',
      },
    ])
  })

  it('jatuh ke pertemuan terakhir per dimensi bila ringkasan semester kosong', () => {
    const rows = buildRaporCocurricularRows(
      dims,
      [],
      [
        score({ dim_id: 'dim-1', predicate: 'Cukup', description: 'Lama', meeting_date: '2026-01-10' }),
        score({ dim_id: 'dim-1', predicate: 'Baik', description: 'Terbaru', meeting_date: '2026-02-10' }),
        score({ dim_id: 'dim-2', predicate: 'Sangat Baik', description: null, meeting_date: '2026-02-01' }),
      ],
    )

    expect(rows.map((row) => [row.code, row.predicate, row.description])).toEqual([
      ['keimanan', 'Sangat Baik', ''],
      ['komunikasi', 'Baik', 'Terbaru'],
    ])
  })

  it('mengabaikan dimensi yang sudah tidak ada di master dan mengurutkan alfabetis', () => {
    const rows = buildRaporCocurricularRows(
      dims,
      [
        score({ dim_id: 'dim-3', predicate: 'Baik' }),
        score({ dim_id: 'dim-1', predicate: 'Baik' }),
        score({ dim_id: 'dim-hilang', predicate: 'Baik' }),
      ],
      [],
    )

    expect(rows.map((row) => row.name)).toEqual(['Komunikasi', 'Kreativitas'])
  })
})
