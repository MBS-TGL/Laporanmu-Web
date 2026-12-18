import { achievementLevelLabel } from '../students/achievementMeta'
import { MONTH_NAMES } from './constants'
import { monthRange } from './recordSummary'

/** Baris minimal `student_achievements` yang dipakai rapor. */
export interface ReportAchievementRow {
  id?: string
  student_id: string
  title: string
  category?: string | null
  level?: string | null
  rank?: string | null
  achieved_at: string
  organizer?: string | null
}

/**
 * Rentang rapor bulanan: bulan terpilih + bulan sebelumnya. Prestasi akhir
 * bulan lalu tetap muncul saat rapor bulan berjalan dicetak.
 */
export function achievementReportRange(year: number, month: number): { from: string; to: string } {
  const prevMonth = month === 1 ? 12 : month - 1
  const prevYear = month === 1 ? year - 1 : year
  return {
    from: monthRange(prevYear, prevMonth).from,
    to: monthRange(year, month).to,
  }
}

/** Tanggal ISO `YYYY-MM-DD` menjadi "13 Desember 2026". */
function formatReportDate(iso: string): string {
  const date = iso.slice(0, 10)
  const [yearText, monthText, dayText] = date.split('-')
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  if (!year || !month || !day || !MONTH_NAMES[month - 1]) return ''
  return `${day} ${MONTH_NAMES[month - 1]} ${year}`
}

/** Satu prestasi sebagai baris pendek untuk kolom Prestasi rapor. */
export function formatReportAchievement(row: ReportAchievementRow): string {
  const head = [row.rank?.trim(), row.title.trim()].filter(Boolean).join(' ')
  const meta = [achievementLevelLabel(row.level), formatReportDate(row.achieved_at)]
    .filter(Boolean)
    .join(', ')
  return meta ? `${head} (${meta})` : head
}

/**
 * Kelompokkan prestasi per santri. Duplikat (judul + tanggal sama per santri)
 * dibuang agar satu lomba tercatat sekali di rapor, dan urutan terbaru dulu.
 */
export function groupReportAchievements(
  rows: ReportAchievementRow[],
): Map<string, ReportAchievementRow[]> {
  const sorted = [...rows].sort((a, b) => b.achieved_at.localeCompare(a.achieved_at))
  const seen = new Set<string>()
  const grouped = new Map<string, ReportAchievementRow[]>()
  for (const row of sorted) {
    const key = `${row.student_id}\u0001${row.title.trim().toLowerCase()}\u0001${row.achieved_at.slice(0, 10)}`
    if (seen.has(key)) continue
    seen.add(key)
    const list = grouped.get(row.student_id) ?? []
    list.push(row)
    grouped.set(row.student_id, list)
  }
  return grouped
}

/** Teks kolom Prestasi per santri, mis. "Juara 1 ...; Juara 2 ...". */
export function achievementTextByStudent(
  rows: ReportAchievementRow[],
): Map<string, string> {
  const texts = new Map<string, string>()
  for (const [studentId, list] of groupReportAchievements(rows)) {
    const text = list.map(formatReportAchievement).join('; ')
    if (text) texts.set(studentId, text)
  }
  return texts
}

/**
 * Teks Prestasi efektif untuk satu kartu rapor.
 *
 * - Rapor baru yang difinalkan punya peta `achievements` di snapshot: snapshot
 *   menang, termasuk nilai kosong (berarti memang tanpa prestasi saat final).
 * - Snapshot lama tanpa peta: pakai teks manual tersimpan, BUKAN data live,
 *   supaya cetak ulang rapor arsip tidak berubah.
 * - Belum final: data terstruktur terbaru, fallback ke teks manual lama.
 */
export function resolveReportAchievementText(args: {
  hasSnapshot: boolean
  snapshotAchievements?: Record<string, string> | null
  studentId: string
  liveDerived?: string | null
  legacyStored?: string | null
}): string | null {
  const { hasSnapshot, snapshotAchievements, studentId, liveDerived, legacyStored } = args
  if (snapshotAchievements) return snapshotAchievements[studentId]?.trim() || null
  if (hasSnapshot) return legacyStored?.trim() || null
  return liveDerived?.trim() || legacyStored?.trim() || null
}
