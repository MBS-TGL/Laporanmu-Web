import type { StudentWarning } from './api'

export type ReasonCategory = 'attendance' | 'points' | 'grades' | 'health' | 'permits'

export const REASON_META: Record<ReasonCategory, { label: string; color: 'rose' | 'amber' | 'sky' | 'purple' | 'indigo' }> = {
  attendance: { label: 'Kehadiran rendah', color: 'sky' },
  points: { label: 'Poin pelanggaran', color: 'rose' },
  grades: { label: 'Nilai di bawah batas', color: 'purple' },
  health: { label: 'Kunjungan kesehatan', color: 'amber' },
  permits: { label: 'Izin lewat tenggat', color: 'indigo' },
}

export const REASON_CATEGORIES = Object.keys(REASON_META) as ReasonCategory[]

/**
 * Petakan teks alasan dari RPC `student_warnings` ke kategori tetap.
 * Urutan cek penting: "Rata-rata nilai..." tidak boleh terbaca sebagai poin.
 */
export function categorizeReason(reason: string): ReasonCategory | null {
  if (/^kehadiran\b/i.test(reason)) return 'attendance'
  if (/^rata-rata nilai\b/i.test(reason)) return 'grades'
  if (/kunjungan kesehatan/i.test(reason)) return 'health'
  if (/izin keluar/i.test(reason)) return 'permits'
  if (/\bpoin\b/i.test(reason)) return 'points'
  return null
}

/** Jumlah santri per kategori alasan (satu santri dihitung sekali per kategori). */
export function countReasonCategories(rows: StudentWarning[]): Record<ReasonCategory, number> {
  const counts: Record<ReasonCategory, number> = {
    attendance: 0,
    points: 0,
    grades: 0,
    health: 0,
    permits: 0,
  }
  for (const row of rows) {
    const seen = new Set<ReasonCategory>()
    for (const reason of row.reasons) {
      const category = categorizeReason(reason)
      if (category && !seen.has(category)) {
        seen.add(category)
        counts[category] += 1
      }
    }
  }
  return counts
}

export interface GroupSummary {
  label: string
  students: number
  avgScore: number
}

/** Ringkasan 5 kelompok teratas (kelas atau asrama) berdasarkan jumlah santri berisiko. */
export function topGroups(
  rows: StudentWarning[],
  key: 'class_name' | 'dorm_name',
  limit = 5,
): GroupSummary[] {
  const map = new Map<string, { students: number; scoreSum: number }>()
  for (const row of rows) {
    const label = row[key]?.trim() || 'Tanpa data'
    const entry = map.get(label) ?? { students: 0, scoreSum: 0 }
    entry.students += 1
    entry.scoreSum += row.risk_score
    map.set(label, entry)
  }
  return [...map.entries()]
    .map(([label, entry]) => ({
      label,
      students: entry.students,
      avgScore: Math.round(entry.scoreSum / entry.students),
    }))
    .sort((a, b) => b.students - a.students || b.avgScore - a.avgScore || a.label.localeCompare(b.label))
    .slice(0, limit)
}
