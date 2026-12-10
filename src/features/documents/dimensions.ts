import type {
  CocurricularDim,
  DimensionUpdate,
  DimensionWithSubs,
  SubDim,
} from './api'

export interface DimensionFields {
  name: string
  description: string
  is_active: boolean
}

export interface ActiveDimension {
  code: string
  name: string
  description: string
  sort_order: number
  sub_dimensions: Array<Pick<SubDim, 'id' | 'name' | 'description' | 'sort_order'>>
}

/** Nilai awal editor dari baris server. */
export function dimensionFields(dim: CocurricularDim): DimensionFields {
  return {
    name: dim.name,
    description: dim.description ?? '',
    is_active: dim.is_active,
  }
}

export function isDimensionDirty(
  dim: CocurricularDim,
  draft: DimensionFields | undefined,
): boolean {
  if (!draft) return false
  return (
    draft.name.trim() !== dim.name ||
    draft.description.trim() !== (dim.description ?? '') ||
    draft.is_active !== dim.is_active
  )
}

/**
 * Baris yang benar-benar berubah saja. `code` tidak ikut dikirim karena
 * dijaga trigger di database; nama/deskripsi dirapikan sebelum disimpan.
 */
export function buildDimensionPayload(
  dims: CocurricularDim[],
  drafts: Record<string, DimensionFields>,
): DimensionUpdate[] {
  return dims.flatMap((dim) => {
    const draft = drafts[dim.code]
    if (!draft || !isDimensionDirty(dim, draft)) return []
    return [
      {
        code: dim.code,
        name: draft.name.trim(),
        description: draft.description.trim(),
        is_active: draft.is_active,
      },
    ]
  })
}

/**
 * Dimensi dan sub dimensi yang masih aktif, urut nama (alfabetis) seperti
 * daftar referensi. Baris terhapus disaring di sini juga supaya hook tetap
 * benar bila query memakai embed tanpa filter.
 */
export function pickActiveDimensions(rows: DimensionWithSubs[]): ActiveDimension[] {
  return rows
    .filter((dim) => dim.is_active && !dim.deleted_at)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((dim) => ({
      code: dim.code,
      name: dim.name,
      description: dim.description,
      sort_order: dim.sort_order,
      sub_dimensions: (dim.cocurricular_sub_dims ?? [])
        .filter((sub) => sub.is_active && !sub.deleted_at)
        .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))
        .map((sub) => ({
          id: sub.id,
          name: sub.name,
          description: sub.description,
          sort_order: sub.sort_order,
        })),
    }))
}
