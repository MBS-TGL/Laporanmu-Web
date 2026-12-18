import {
  ACTIVITY_KEYS,
  ACTIVITY_STATUS_CYCLE,
  ACTIVITY_STATUS_ORDER,
} from './constants'
import type { ActivityKey, ActivityStatus, StudentActivityMarks } from './types'

export interface ActivityMarkSummary {
  filled: number
  H: number
  U: number
  A: number
}

export function nextActivityStatus(current: ActivityStatus | ''): ActivityStatus | '' {
  const index = ACTIVITY_STATUS_CYCLE.indexOf(current)
  return ACTIVITY_STATUS_CYCLE[(index + 1) % ACTIVITY_STATUS_CYCLE.length]
}

export function setActivityMark(
  marks: StudentActivityMarks,
  key: ActivityKey,
  status: ActivityStatus | '',
): StudentActivityMarks {
  const next = { ...marks }
  if (status === '') delete next[key]
  else next[key] = status
  return next
}

export function cycleActivityMark(
  marks: StudentActivityMarks,
  key: ActivityKey,
): StudentActivityMarks {
  return setActivityMark(marks, key, nextActivityStatus(marks[key] ?? ''))
}

/** Bersihkan data dari DB: hanya key kegiatan dan status yang dikenal. */
export function normalizeActivityMarks(raw: unknown): StudentActivityMarks {
  const out: StudentActivityMarks = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  const source = raw as Record<string, unknown>
  for (const key of ACTIVITY_KEYS) {
    const value = source[key]
    if (
      typeof value === 'string' &&
      (ACTIVITY_STATUS_ORDER as readonly string[]).includes(value)
    ) {
      out[key] = value as ActivityStatus
    }
  }
  return out
}

export function summarizeActivityMarks(marks: StudentActivityMarks): ActivityMarkSummary {
  const summary: ActivityMarkSummary = { filled: 0, H: 0, U: 0, A: 0 }
  for (const key of ACTIVITY_KEYS) {
    const status = marks[key]
    if (!status) continue
    summary.filled += 1
    summary[status] += 1
  }
  return summary
}

export function activityMarksEqual(
  a: StudentActivityMarks,
  b: StudentActivityMarks,
): boolean {
  for (const key of ACTIVITY_KEYS) {
    if ((a[key] ?? '') !== (b[key] ?? '')) return false
  }
  return true
}
