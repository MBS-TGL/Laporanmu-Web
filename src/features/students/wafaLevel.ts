import { WAFA_LEVEL_ORDER, type WafaLevel, type WafaProgress } from './types'

export interface WafaLevelPoint {
  level: WafaLevel
  at: string | null
}

/**
 * Mencari tingkat Wafa tertinggi yang pernah dicapai dari daftar riwayat.
 * Berguna untuk memastikan remedial tingkat rendah tidak menurunkan badge santri.
 * @param rows Daftar riwayat ujian santri
 * @returns {WafaLevelPoint | null} Objek berisi level tertinggi dan waktu pencatatannya
 */
export function latestWafaLevel(
  rows: Pick<WafaProgress, 'level' | 'created_at'>[],
): WafaLevelPoint | null {
  if (!rows.length) return null

  let bestIndex = -1
  let bestCreatedAt = ''

  for (const row of rows) {
    const idx = WAFA_LEVEL_ORDER.indexOf(row.level)
    if (idx === -1) continue

    if (idx > bestIndex) {
      bestIndex = idx
      bestCreatedAt = row.created_at
    } else if (idx === bestIndex) {
      // Jika level sama, ambil yang pencatatannya paling baru
      if (row.created_at > bestCreatedAt) {
        bestCreatedAt = row.created_at
      }
    }
  }

  if (bestIndex === -1) return null

  return {
    level: WAFA_LEVEL_ORDER[bestIndex],
    at: bestCreatedAt || null,
  }
}
