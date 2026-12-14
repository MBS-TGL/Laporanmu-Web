import type { Dayjs } from 'dayjs'
import type { AchievementSharedPatch } from '../extras/api'

export type AchievementBulkField =
  | 'title'
  | 'category'
  | 'achievement_type'
  | 'level'
  | 'rank'
  | 'organizer'
  | 'achieved_at'

export interface AchievementBulkValues {
  title?: string
  category?: string
  achievement_type?: string
  level?: string
  rank?: string
  organizer?: string
  achieved_at?: Dayjs
}

/**
 * Ubah massal hanya mengirim field yang disentuh pengguna. Field yang tidak
 * disentuh tidak ikut, sehingga nilai berbeda antar baris tidak tertimpa tanpa
 * sengaja. Field yang dikosongkan dikirim null (bukan diabaikan).
 */
export function buildAchievementBulkPatch(
  values: AchievementBulkValues,
  touched: Partial<Record<AchievementBulkField, boolean>>,
): AchievementSharedPatch {
  const patch: AchievementSharedPatch = {}

  if (touched.title && values.title !== undefined) {
    const title = values.title.trim()
    if (title) patch.title = title
  }
  if (touched.category && values.category) patch.category = values.category
  if (touched.achievement_type) patch.achievement_type = values.achievement_type || null
  if (touched.level) patch.level = values.level || null
  if (touched.rank) patch.rank = values.rank?.trim() || null
  if (touched.organizer) patch.organizer = values.organizer?.trim() || null
  if (touched.achieved_at && values.achieved_at) {
    patch.achieved_at = values.achieved_at.format('YYYY-MM-DD')
    // Tahun ajaran diturunkan trigger DB dari tanggal baru; null mencegah
    // tahun lama menempel pada tanggal yang berubah.
    patch.academic_year_id = null
  }

  return patch
}
