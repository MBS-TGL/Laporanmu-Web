import type { AuditLog } from './types'

/** Tone pil per aksi audit; aksi tak dikenal jatuh ke netral. */
export function actionTone(action: string): 'success' | 'primary' | 'error' | 'warning' | 'neutral' {
  switch (action) {
    case 'INSERT':
      return 'success'
    case 'UPDATE':
      return 'primary'
    case 'DELETE':
      return 'error'
    case 'EXPORT':
      return 'warning'
    default:
      return 'neutral'
  }
}

export interface AuditGroup {
  /** Kunci stabil untuk React. */
  key: string
  action: string
  tableNames: string[]
  actors: string[]
  count: number
  /** Terbaru (paling akhir) di grup. */
  latest: string
  /** Terlama di grup. */
  earliest: string
  /** true bila berisi lebih dari satu kejadian yang identik berurutan. */
  collapsed: boolean
}

/**
 * Ringkas kejadian audit yang identik dan berurutan (aksi + pelaku + tabel
 * sama) menjadi satu baris `LOGIN ×5`. Tanpa ini, lima login beruntun dari
 * akun yang sama memenuhi seluruh daftar dan aktivitas lain tenggelam.
 *
 * Log diasumsikan sudah urut terbaru-dulu (seperti dari API).
 */
export function groupAuditLogs(logs: AuditLog[]): AuditGroup[] {
  const groups: AuditGroup[] = []

  for (const log of logs) {
    const actor = log.actor_name ?? 'Sistem'
    const table = log.table_name ?? ''
    const prev = groups[groups.length - 1]
    const sameAsPrev =
      prev !== undefined &&
      prev.action === log.action &&
      prev.actors.length === 1 &&
      prev.actors[0] === actor &&
      prev.tableNames.length <= 1 &&
      (prev.tableNames[0] ?? '') === table

    if (sameAsPrev) {
      prev.count += 1
      prev.collapsed = true
      prev.earliest = log.created_at
      if (table && prev.tableNames.length === 0) prev.tableNames = [table]
      continue
    }

    groups.push({
      key: log.id,
      action: log.action,
      tableNames: table ? [table] : [],
      actors: [actor],
      count: 1,
      latest: log.created_at,
      earliest: log.created_at,
      collapsed: false,
    })
  }

  return groups
}
