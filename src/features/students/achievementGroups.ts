import type { Achievement } from '../extras/api'

/**
 * Satu lomba bisa tercatat sebagai beberapa baris (satu per santri) karena
 * `student_achievements` tidak punya kolom group_id. Grup di sini adalah
 * tampilan turunan: baris dengan seluruh field bersama yang sama dianggap
 * satu lomba.
 */
export interface AchievementGroup {
  /** Kunci stabil turunan field, dipakai sebagai rowKey tabel grup. */
  key: string
  rows: Achievement[]
  title: string
  category: string
  achievementType: string | null
  level: string | null
  rank: string | null
  organizer: string | null
  achievedAt: string
  academicYearId: string | null
  semester: string | null
  /** Lampiran milik anggota pertama yang punya; lampiran bersifat per santri. */
  attachmentUrl: string | null
}

const normalize = (value: string | null | undefined) => (value ?? '').trim().toLowerCase()

const SEPARATOR = '\u0001'

/**
 * Field yang harus sama agar beberapa baris dianggap satu lomba.
 * `attachment_url`, `note`, dan `student_id` sengaja tidak ikut: ketiganya
 * bisa berbeda antar anggota satu lomba.
 */
export function achievementGroupKey(row: Achievement): string {
  return [
    normalize(row.title),
    row.category,
    row.achievement_type ?? '',
    row.level ?? '',
    normalize(row.rank),
    normalize(row.organizer),
    row.achieved_at,
    row.academic_year_id ?? '',
    row.semester ?? '',
  ].join(SEPARATOR)
}

/** Kelompokkan baris (urutan tetap seperti input: terbaru dulu dari query). */
export function groupAchievements(rows: Achievement[]): AchievementGroup[] {
  const groups = new Map<string, AchievementGroup>()

  for (const row of rows) {
    const key = achievementGroupKey(row)
    const existing = groups.get(key)
    if (existing) {
      existing.rows.push(row)
      if (!existing.attachmentUrl && row.attachment_url) existing.attachmentUrl = row.attachment_url
      continue
    }
    groups.set(key, {
      key,
      rows: [row],
      title: row.title,
      category: row.category,
      achievementType: row.achievement_type,
      level: row.level,
      rank: row.rank,
      organizer: row.organizer,
      achievedAt: row.achieved_at,
      academicYearId: row.academic_year_id,
      semester: row.semester,
      attachmentUrl: row.attachment_url,
    })
  }

  return Array.from(groups.values())
}

/** Semua id baris milik grup yang dipilih (aksi massal bekerja per baris). */
export function resolveMemberIds(
  groups: AchievementGroup[],
  keys: readonly string[],
): string[] {
  if (keys.length === 0) return []
  const wanted = new Set(keys)
  const ids: string[] = []
  for (const group of groups) {
    if (!wanted.has(group.key)) continue
    for (const row of group.rows) ids.push(row.id)
  }
  return ids
}

/** Cari grup dari himpunan tanpa filter, agar kelola peserta selalu melihat semua anggota. */
export function findGroup(groups: AchievementGroup[], key: string | null): AchievementGroup | null {
  if (!key) return null
  return groups.find((group) => group.key === key) ?? null
}
