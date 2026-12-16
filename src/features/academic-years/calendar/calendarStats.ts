import { utcDateOnly } from '../../../shared/utils/dateOnly'
import { effectiveImpact } from './calendarMeta'
import type { CalendarEventCategory, CalendarEventImpact } from './types'

export interface CalendarStatsYear {
  start_date: string | null
  end_date: string | null
}

export type CalendarStatsTarget = 'ALL' | 'SMP' | 'SMA'

export interface CalendarStatsEvent {
  category: CalendarEventCategory
  impact?: CalendarEventImpact | string | null
  target_level?: 'ALL' | 'SMP' | 'SMA' | null
  start_date: string
  end_date: string
}

export interface CalendarStats {
  totalDays: number
  effectiveDays: number
  examDays: number
  holidaySundayDays: number
}

const MS_DAY = 86_400_000

function parseIso(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

function toIso(ms: number): string {
  return utcDateOnly(new Date(ms))
}

function addEventDates(
  set: Set<string>,
  event: CalendarStatsEvent,
  startMs: number,
  endMs: number,
) {
  const from = Math.max(parseIso(event.start_date), startMs)
  const to = Math.min(parseIso(event.end_date), endMs)
  for (let ms = from; ms <= to; ms += MS_DAY) set.add(toIso(ms))
}

function matchesTarget(event: CalendarStatsEvent, target: CalendarStatsTarget): boolean {
  if (target === 'ALL') return true
  const level = event.target_level ?? 'ALL'
  return level === 'ALL' || level === target
}

/**
 * Hitung hari efektif KBM: Senin-Sabtu efektif, Ahad selalu libur;
 * dampak `holiday` dan `exam_mode` dipisahkan dari hari efektif. `impact`
 * menang atas kategori bila sudah diisi.
 */
export function computeCalendarStats(
  year: CalendarStatsYear,
  events: CalendarStatsEvent[],
  target: CalendarStatsTarget = 'ALL',
): CalendarStats {
  if (!year.start_date || !year.end_date) {
    return { totalDays: 0, effectiveDays: 0, examDays: 0, holidaySundayDays: 0 }
  }
  const startMs = parseIso(year.start_date)
  const endMs = parseIso(year.end_date)
  if (endMs < startMs) {
    return { totalDays: 0, effectiveDays: 0, examDays: 0, holidaySundayDays: 0 }
  }

  const holidayDates = new Set<string>()
  const examDates = new Set<string>()
  for (const event of events) {
    if (!matchesTarget(event, target)) continue
    const impact = effectiveImpact(event.impact, event.category)
    if (impact === 'holiday') addEventDates(holidayDates, event, startMs, endMs)
    else if (impact === 'exam_mode') addEventDates(examDates, event, startMs, endMs)
  }

  let totalDays = 0
  let effectiveDays = 0
  let examDays = 0
  let holidaySundayDays = 0
  for (let ms = startMs; ms <= endMs; ms += MS_DAY) {
    totalDays += 1
    const date = toIso(ms)
    const isSunday = new Date(ms).getUTCDay() === 0
    if (isSunday || holidayDates.has(date)) {
      holidaySundayDays += 1
    } else if (examDates.has(date)) {
      examDays += 1
    } else {
      effectiveDays += 1
    }
  }

  return { totalDays, effectiveDays, examDays, holidaySundayDays }
}
