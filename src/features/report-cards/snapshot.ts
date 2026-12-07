import type { PrintSettings } from './print/adapters'
import type { ReportCardStudent, ReportSnapshot } from './types'

interface BuildSnapshotArgs {
  settings: PrintSettings
  className: string
  /** Grade kelas saat finalisasi; dibekukan untuk aturan SMP/SMA tabel halaqah. */
  grade?: string | null
  academicYear: string
  musyrif: string | null
  criteriaLabels: Record<string, { id?: string; ar?: string } | undefined>
  roster?: ReportCardStudent[]
}

/**
 * Bekukan tampilan rapor saat finalisasi. Struktur sengaja datar dan
 * versioned supaya pembaca lama tetap bisa mengenali snapshot yang dibuat
 * di masa depan (atau mengabaikannya bila versi tak dikenal).
 */
export function buildReportSnapshot(args: BuildSnapshotArgs): ReportSnapshot {
  return {
    version: 1,
    settings: args.settings,
    className: args.className,
    grade: args.grade ?? null,
    academicYear: args.academicYear,
    musyrif: args.musyrif,
    criteriaLabels: args.criteriaLabels,
    roster: args.roster ?? [],
  }
}

/** Validasi ringan snapshot dari DB (jsonb bisa berbentuk apa saja). */
export function readSnapshot(value: unknown): ReportSnapshot | null {
  if (!value || typeof value !== 'object') return null
  const snap = value as Partial<ReportSnapshot>
  if (snap.version !== 1) return null
  if (!snap.settings || typeof snap.settings !== 'object') return null
  return snap as ReportSnapshot
}
