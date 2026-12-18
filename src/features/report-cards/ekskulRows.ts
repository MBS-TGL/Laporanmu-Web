import type { EkskulRow } from './types'

/** Petakan `score` lama (data rapor sebelum predikat A-D) ke predikat. */
function legacyPredicate(score: unknown): string | null {
  if (typeof score !== 'number' || Number.isNaN(score)) return null
  if (score >= 90) return 'A'
  if (score >= 80) return 'B'
  if (score >= 70) return 'C'
  return 'D'
}

function normalizeRow(row: EkskulRow & { score?: unknown }): EkskulRow | null {
  const name = row?.name?.trim()
  if (!name) return null
  const predicate =
    row.predicate?.trim() || legacyPredicate((row as { score?: unknown }).score)
  return {
    name,
    predicate: predicate || null,
    note: row.note ?? null,
  }
}

/**
 * Gabungkan ekskul tersimpan (punya predikat/deskripsi hasil isian guru) dengan
 * keikutsertaan live dari modul Ekstrakurikuler. Baris tersimpan menang; nilai
 * live hanya mengisi kolom yang masih kosong, dan kegiatan yang belum tercatat
 * ditambahkan otomatis.
 */
export function mergeEkskulRows(
  saved: EkskulRow[] | null | undefined,
  live: EkskulRow[] | null | undefined,
): EkskulRow[] {
  const result: EkskulRow[] = []
  const byName = new Map<string, EkskulRow>()

  for (const raw of saved ?? []) {
    const row = normalizeRow(raw as EkskulRow & { score?: unknown })
    if (!row) continue
    const key = row.name.toLowerCase()
    if (byName.has(key)) continue
    result.push(row)
    byName.set(key, row)
  }

  for (const raw of live ?? []) {
    const row = normalizeRow(raw)
    if (!row) continue
    const key = row.name.toLowerCase()
    const existing = byName.get(key)
    if (!existing) {
      result.push({ name: row.name, predicate: row.predicate, note: row.note ?? '' })
      byName.set(key, row)
      continue
    }
    if (existing.predicate == null && row.predicate != null) {
      existing.predicate = row.predicate
    }
    if (!existing.note?.trim() && row.note?.trim()) {
      existing.note = row.note
    }
  }

  return result
}
