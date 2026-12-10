import { describe, expect, it } from 'vitest'
import type { CocurricularDim, DimensionWithSubs, SubDim } from './api'
import {
  buildDimensionPayload,
  dimensionFields,
  isDimensionDirty,
  pickActiveDimensions,
} from './dimensions'

function dim(overrides: Partial<CocurricularDim> = {}): CocurricularDim {
  return {
    id: 'dim-1',
    code: 'keimanan',
    name: 'Keimanan',
    description: 'Deskripsi awal',
    is_active: true,
    sort_order: 1,
    deleted_at: null,
    ...overrides,
  }
}

function sub(overrides: Partial<SubDim> = {}): SubDim {
  return {
    id: 'sub-1',
    dimension_code: 'keimanan',
    name: 'Sub satu',
    description: '',
    is_active: true,
    is_locked: false,
    sort_order: 0,
    deleted_at: null,
    ...overrides,
  }
}

function withSubs(
  base: CocurricularDim,
  subs: SubDim[],
): DimensionWithSubs {
  return { ...base, cocurricular_sub_dims: subs }
}

describe('pelacakan dirty dimensi', () => {
  it('tanpa draft dianggap bersih', () => {
    expect(isDimensionDirty(dim(), undefined)).toBe(false)
  })

  it('mendeteksi perubahan nama, deskripsi, dan status aktif', () => {
    const row = dim()
    expect(isDimensionDirty(row, dimensionFields(row))).toBe(false)
    expect(isDimensionDirty(row, { ...dimensionFields(row), name: 'Nama baru' })).toBe(true)
    expect(isDimensionDirty(row, { ...dimensionFields(row), description: 'Baru' })).toBe(true)
    expect(isDimensionDirty(row, { ...dimensionFields(row), is_active: false })).toBe(true)
  })
})

describe('buildDimensionPayload', () => {
  it('hanya mengirim baris yang berubah dan merapikan spasi', () => {
    const clean = dim()
    const changed = dim({ id: 'dim-2', code: 'kewargaan', name: 'Kewargaan' })
    const drafts = {
      kewargaan: {
        name: '  Kewargaan Baru  ',
        description: '  Deskripsi baru  ',
        is_active: false,
      },
    }

    expect(buildDimensionPayload([clean, changed], drafts)).toEqual([
      {
        code: 'kewargaan',
        name: 'Kewargaan Baru',
        description: 'Deskripsi baru',
        is_active: false,
      },
    ])
  })

  it('mengabaikan draft yang kembali sama dengan nilai server', () => {
    const row = dim()
    const drafts = { keimanan: { ...dimensionFields(row), name: `${row.name} ` } }
    expect(buildDimensionPayload([row], drafts)).toEqual([])
  })

  it('mengabaikan draft untuk kode yang tidak ada di data', () => {
    expect(
      buildDimensionPayload([dim()], {
        tidak_ada: { name: 'X', description: '', is_active: true },
      }),
    ).toEqual([])
  })
})

describe('pickActiveDimensions', () => {
  it('menyaring dimensi dan sub dimensi nonaktif atau terhapus', () => {
    const rows = [
      withSubs(dim({ code: 'komunikasi', name: 'Komunikasi', sort_order: 2 }), []),
      withSubs(dim({ code: 'kreativitas', name: 'Kreativitas', sort_order: 1 }), []),
      withSubs(
        dim({ id: 'dim-2', code: 'keimanan', name: 'Keimanan', sort_order: 9 }),
        [
          sub({ id: 'sub-2', name: 'Sub dua', sort_order: 2 }),
          sub({ id: 'sub-1', name: 'Sub satu', sort_order: 1 }),
          sub({ id: 'sub-3', name: 'Sub mati', is_active: false }),
          sub({ id: 'sub-4', name: 'Sub hapus', deleted_at: '2026-01-01' }),
        ],
      ),
      withSubs(dim({ id: 'dim-3', code: 'kesehatan', name: 'Kesehatan', is_active: false }), []),
      withSubs(dim({ id: 'dim-4', code: 'kolaborasi', name: 'Kolaborasi', deleted_at: '2026-01-01' }), []),
    ]

    const result = pickActiveDimensions(rows)

    // Alfabetis, bukan sort_order: Keimanan (9), Komunikasi (2), Kreativitas (1).
    expect(result.map((row) => row.code)).toEqual(['keimanan', 'komunikasi', 'kreativitas'])
    expect(result[0].sub_dimensions.map((row) => row.id)).toEqual(['sub-1', 'sub-2'])
    expect(result[0].sub_dimensions[0]).toEqual({
      id: 'sub-1',
      name: 'Sub satu',
      description: '',
      sort_order: 1,
    })
  })
})
