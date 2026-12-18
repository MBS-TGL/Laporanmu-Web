export interface TahfidzInsightRow {
  student_id: string
  student_name: string
  class_name: string | null
  ziyadah: number
  murojaah: number
  excellent: number
  good: number
  needs_work: number
  unrated: number
  verified: number
  total: number
  last_recorded_at: string | null
  target_juz: number
  completed_juz: number
  has_target: boolean
}

export interface TahfidzInsightSummary {
  total: number
  ziyadah: number
  murojaah: number
  verified: number
  unverified: number
  activeStudents: number
  excellent: number
  good: number
  needsWork: number
  unrated: number
  targetCount: number
  targetAchieved: number
  avgTargetProgress: number
}

export function summarizeTahfidz(rows: TahfidzInsightRow[]): TahfidzInsightSummary {
  let total = 0
  let ziyadah = 0
  let murojaah = 0
  let verified = 0
  let excellent = 0
  let good = 0
  let needsWork = 0
  let unrated = 0
  let activeStudents = 0
  let targetCount = 0
  let targetAchieved = 0
  let progressSum = 0

  for (const row of rows) {
    total += row.total
    ziyadah += row.ziyadah
    murojaah += row.murojaah
    verified += row.verified
    excellent += row.excellent
    good += row.good
    needsWork += row.needs_work
    unrated += row.unrated
    if (row.total > 0) activeStudents += 1
    if (row.has_target && row.target_juz > 0) {
      targetCount += 1
      const done = Math.min(row.completed_juz, row.target_juz)
      progressSum += Math.min(Math.round((done / row.target_juz) * 100), 100)
      if (done >= row.target_juz) targetAchieved += 1
    }
  }

  return {
    total,
    ziyadah,
    murojaah,
    verified,
    unverified: Math.max(total - verified, 0),
    activeStudents,
    excellent,
    good,
    needsWork,
    unrated,
    targetCount,
    targetAchieved,
    avgTargetProgress: targetCount > 0 ? Math.round(progressSum / targetCount) : 0,
  }
}

/** Santri dengan setoran terbanyak; seri diurutkan berdasarkan nama. */
export function topReciters(rows: TahfidzInsightRow[], limit = 5): TahfidzInsightRow[] {
  return [...rows]
    .filter((row) => row.total > 0)
    .sort(
      (a, b) =>
        b.total - a.total ||
        b.verified - a.verified ||
        a.student_name.localeCompare(b.student_name),
    )
    .slice(0, limit)
}
