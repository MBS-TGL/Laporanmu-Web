import type { StudentWarning } from './api'

const SEVERITY_LABEL = { high: 'Kritis', medium: 'Perlu perhatian', low: 'Pantau' } as const

export type WarningSeverity = keyof typeof SEVERITY_LABEL

export function severityOf(riskScore: number): WarningSeverity {
  if (riskScore >= 6) return 'high'
  if (riskScore >= 3) return 'medium'
  return 'low'
}

export function severityLabel(riskScore: number): string {
  return SEVERITY_LABEL[severityOf(riskScore)]
}

/** Urutkan: skor tertinggi dulu, lalu nama. Dipakai agar urutan tidak bergantung DB. */
export function sortWarnings(rows: StudentWarning[]): StudentWarning[] {
  return [...rows].sort(
    (a, b) => b.risk_score - a.risk_score || a.student_name.localeCompare(b.student_name),
  )
}

export function countBySeverity(rows: StudentWarning[]): Record<WarningSeverity, number> {
  const out: Record<WarningSeverity, number> = { high: 0, medium: 0, low: 0 }
  for (const row of rows) out[severityOf(row.risk_score)] += 1
  return out
}
