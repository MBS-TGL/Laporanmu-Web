import type { PrintSettings } from './print/adapters'
import type { ReportCardStudent, ReportSnapshot } from './types'

interface BuildSnapshotArgs {
  settings: PrintSettings
  className: string
  /** Grade kelas saat finalisasi; dibekukan untuk aturan SMP/SMA tabel halaqah. */
  grade?: string | null
  /** Capaian juz per santri; dibekukan agar baris juz rapor tidak berubah. */
  oralJuz?: Record<string, number[]>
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
    // Hanya disimpan bila ada, supaya snapshot rapor non-lisan tetap identik
    // dengan bentuk lama (tidak menambah field kosong).
    ...(args.oralJuz && Object.keys(args.oralJuz).length > 0 ? { oralJuz: args.oralJuz } : {}),
    academicYear: args.academicYear,
    musyrif: args.musyrif,
    criteriaLabels: args.criteriaLabels,
    roster: args.roster ?? [],
  }
}

/**
 * Capaian juz yang dipakai untuk mencetak satu santri.
 *
 * Snapshot MENANG atas data live, tetapi HANYA bila snapshot itu memang memuat
 * data juz. Snapshot lama (dibuat sebelum pembekuan ada) tidak punya `oralJuz`
 * sama sekali, dan untuk itu data live dipakai agar rapor lama tetap utuh —
 * bukan kehilangan baris juz yang sejak awal tercetak.
 */
export function resolveOralJuz(
  snapshot: ReportSnapshot | null,
  studentId: string,
  liveJuz: number[] | undefined,
): number[] | undefined {
  if (!snapshot) return liveJuz
  // Tidak ada peta juz di snapshot = snapshot lama, pakai live.
  if (!snapshot.oralJuz) return liveJuz
  // Ada peta: snapshot yang berkuasa. Santri yang tidak tercatat di peta itu
  // memang tidak punya capaian saat difinalkan, jadi jangan pinjam data live.
  return snapshot.oralJuz[studentId] ?? undefined
}

/** Validasi ringan snapshot dari DB (jsonb bisa berbentuk apa saja). */
export function readSnapshot(value: unknown): ReportSnapshot | null {
  if (!value || typeof value !== 'object') return null
  const snap = value as Partial<ReportSnapshot>
  if (snap.version !== 1) return null
  if (!snap.settings || typeof snap.settings !== 'object') return null
  return { ...snap, oralJuz: readOralJuz(snap.oralJuz) } as ReportSnapshot
}

/**
 * Snapshot berasal dari jsonb yang bisa berisi bentuk apa pun. `oralJuz` hanya
 * dipakai bila benar-benar peta id -> daftar angka sah; selain itu diabaikan
 * (dibaca `undefined`) supaya rapor jatuh ke perilaku lama, bukan mencetak
 * baris juz yang salah.
 */
function readOralJuz(value: unknown): Record<string, number[]> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const result: Record<string, number[]> = {}
  for (const [studentId, list] of Object.entries(value as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue
    const juz = list.filter(
      (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 30,
    )
    if (juz.length > 0) result[studentId] = juz
  }
  return Object.keys(result).length > 0 ? result : undefined
}
