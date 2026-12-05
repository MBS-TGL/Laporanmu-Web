import type { IntegrityIssue } from './types'

interface MergedMeta {
  label: string
  detail: string
}

/**
 * Pemeriksaan yang ditampilkan sebagai satu baris.
 *
 * `refs_dead_class` dan `refs_dead_dorm` adalah dua hitungan RPC tetapi satu
 * tindakan: `runDetachRefs()` melepas keduanya dalam satu operasi. Menampilkannya
 * terpisah menghasilkan dua baris yang tombol Perbaikinya melakukan hal yang
 * sama, dan skor integritas ikut menghitung satu masalah dua kali.
 */
const MERGED_META: Record<string, MergedMeta> = {
  refs_dead_links: {
    label: 'Relasi Kelas & Asrama Santri',
    detail:
      'Santri masih merujuk ke kelas atau asrama yang sudah diarsipkan. Perbaikan akan melepas relasi tersebut.',
  },
}

/** Pemeriksaan yang menjadi bagian dari baris gabungan. */
const PART_OF: Record<string, string> = {
  refs_dead_class: 'refs_dead_links',
  refs_dead_dorm: 'refs_dead_links',
}

export interface IntegrityGroup {
  id: string
  label: string
  detail: string
  count: number
  /** Ada perbaikan otomatis yang aman dijalankan. */
  fixable: boolean
  /** Berapa pemeriksaan RPC yang digabung menjadi baris ini. */
  parts: number
}

/**
 * Gabungkan hasil pemeriksaan dan urutkan: yang butuh tindakan lebih dulu.
 * Baris tanpa temuan tetap dipertahankan (itu buktinya sistem sudah diperiksa),
 * tetapi jatuh ke bawah dan mempertahankan urutan aslinya.
 */
export function groupIntegrityIssues(issues: IntegrityIssue[]): IntegrityGroup[] {
  const ordered: IntegrityGroup[] = []
  const byId = new Map<string, IntegrityGroup>()

  for (const issue of issues) {
    const groupId = PART_OF[issue.id] ?? issue.id
    const existing = byId.get(groupId)
    if (existing) {
      existing.count += issue.count
      existing.parts += 1
      existing.fixable = existing.fixable || issue.fixable
      continue
    }
    const merged = MERGED_META[groupId]
    const group: IntegrityGroup = {
      id: groupId,
      label: merged?.label ?? issue.label,
      detail: merged?.detail ?? issue.detail,
      count: issue.count,
      fixable: issue.fixable,
      parts: 1,
    }
    byId.set(groupId, group)
    ordered.push(group)
  }

  return ordered.sort((a, b) => {
    const aHasIssue = a.count > 0 ? 1 : 0
    const bHasIssue = b.count > 0 ? 1 : 0
    if (aHasIssue !== bHasIssue) return bHasIssue - aHasIssue
    if (a.fixable !== b.fixable) return a.fixable ? -1 : 1
    return b.count - a.count
  })
}

/** Skor = persentase baris grup yang bersih. Dihitung dari grup, bukan RPC mentah. */
export function integrityScore(groups: IntegrityGroup[]): number {
  if (groups.length === 0) return 100
  const passed = groups.filter((g) => g.count === 0).length
  return Math.round((passed / groups.length) * 100)
}

/** Temuan yang tidak punya perbaikan otomatis: butuh tindakan manusia. */
export function criticalCount(groups: IntegrityGroup[]): number {
  return groups.filter((g) => g.count > 0 && !g.fixable).length
}
