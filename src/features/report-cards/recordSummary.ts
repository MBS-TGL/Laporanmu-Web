/**
 * Rekap read-only untuk drawer Data Pendukung.
 *
 * Semua fungsi di sini murni (tanpa I/O) supaya bisa dites tanpa database.
 * Sumbernya data yang SUDAH dicatat modul lain:
 * - `behavior_reports` (pelanggaran/ibadah harian, punya `reported_at`)
 * - `tahfidz_records` (setoran hafalan, punya `kind` + `recorded_at`)
 *
 * Tujuan: musyrif melihat apa yang sudah tercatat sebelum mengisi raport bulanan,
 * bukan mengetik ulang. Tidak ada nilai yang disimpan balik dari sini.
 */

/** Baris minimal `behavior_reports` yang dibutuhkan rekap. */
export interface BehaviorSummaryRow {
  student_id: string
  points: number
  rule_name?: string | null
  rule_category?: string | null
  reported_at: string
}

/** Baris minimal `tahfidz_records` yang dibutuhkan rekap. */
export interface TahfidzSummaryRow {
  student_id: string
  kind: 'ziyadah' | 'murojaah'
  recorded_at: string
}

export interface BehaviorTally {
  ruleName: string
  count: number
  points: number
}

export interface StudentRecordSummary {
  /** Rekap pelanggaran per aturan, urut dari yang paling sering. */
  behaviors: BehaviorTally[]
  /** Total poin pelanggaran (negatif) pada periode. */
  behaviorPoints: number
  /** Jumlah setoran per jenis pada periode. */
  ziyadah: number
  murojaah: number
  tahfidzTotal: number
}

export const EMPTY_RECORD_SUMMARY: StudentRecordSummary = {
  behaviors: [],
  behaviorPoints: 0,
  ziyadah: 0,
  murojaah: 0,
  tahfidzTotal: 0,
}

/** Batas awal/akhir bulan dalam format `YYYY-MM-DD`, inklusif. */
export function monthRange(year: number, month: number): { from: string; to: string } {
  const pad = (n: number) => String(n).padStart(2, '0')
  const lastDay = new Date(year, month, 0).getDate()
  return {
    from: `${year}-${pad(month)}-01`,
    to: `${year}-${pad(month)}-${pad(lastDay)}`,
  }
}

/** Tanggal (YYYY-MM-DD) sebuah timestamp masuk rentang inklusif. */
function inRange(iso: string, from: string, to: string): boolean {
  const day = iso.slice(0, 10)
  return day >= from && day <= to
}

/**
 * Susun rekap satu santri dari baris mentah.
 * Aturan tanpa nama digabung ke label "Lainnya" agar tetap terhitung.
 */
export function summarizeRecords(
  studentId: string,
  behaviorRows: BehaviorSummaryRow[],
  tahfidzRows: TahfidzSummaryRow[],
  from: string,
  to: string,
): StudentRecordSummary {
  const byRule = new Map<string, BehaviorTally>()
  let behaviorPoints = 0
  let ziyadah = 0
  let murojaah = 0

  for (const row of behaviorRows) {
    if (row.student_id !== studentId) continue
    if (!inRange(row.reported_at, from, to)) continue
    // Hanya pelanggaran yang direkap; prestasi punya jalur sendiri.
    if (row.points >= 0) continue
    const name = row.rule_name?.trim() || 'Lainnya'
    const tally = byRule.get(name) ?? { ruleName: name, count: 0, points: 0 }
    tally.count += 1
    tally.points += row.points
    byRule.set(name, tally)
    behaviorPoints += row.points
  }

  for (const row of tahfidzRows) {
    if (row.student_id !== studentId) continue
    if (!inRange(row.recorded_at, from, to)) continue
    if (row.kind === 'ziyadah') ziyadah += 1
    else if (row.kind === 'murojaah') murojaah += 1
  }

  return {
    behaviors: [...byRule.values()].sort((a, b) => b.count - a.count || a.ruleName.localeCompare(b.ruleName)),
    behaviorPoints,
    ziyadah,
    murojaah,
    tahfidzTotal: ziyadah + murojaah,
  }
}

/** Teks ringkas untuk chip, mis. "12 setoran · 8 ziyadah · 4 murojaah". */
export function formatTahfidzSummary(summary: StudentRecordSummary): string | null {
  if (summary.tahfidzTotal === 0) return null
  return `${summary.tahfidzTotal} setoran · ${summary.ziyadah} ziyadah · ${summary.murojaah} murojaah`
}

/** Teks ringkas pelanggaran, mis. "4 catatan · −13 poin". */
export function formatBehaviorSummary(summary: StudentRecordSummary): string | null {
  const count = summary.behaviors.reduce((sum, b) => sum + b.count, 0)
  if (count === 0) return null
  return `${count} catatan · ${summary.behaviorPoints} poin`
}
