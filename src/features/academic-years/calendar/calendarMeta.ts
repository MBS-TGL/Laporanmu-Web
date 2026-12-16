import type { CalendarEventCategory, CalendarEventImpact } from './types'

export const CATEGORY_META: Record<
  CalendarEventCategory,
  { label: string; tagColor: 'blue' | 'purple' | 'orange' | 'green' | 'default' }
> = {
  akademik: { label: 'Akademik', tagColor: 'blue' },
  pondok: { label: 'Pondok', tagColor: 'purple' },
  ujian: { label: 'Ujian', tagColor: 'orange' },
  libur: { label: 'Libur', tagColor: 'green' },
  umum: { label: 'Kegiatan', tagColor: 'default' },
}

export const IMPACT_OPTIONS: { value: CalendarEventImpact; label: string }[] = [
  { value: 'non_regular', label: 'KBM non-reguler' },
  { value: 'holiday', label: 'Absensi KBM diliburkan' },
  { value: 'exam_mode', label: 'Mode jadwal ujian' },
  { value: 'grade_deadline', label: 'Batas akhir input nilai' },
  { value: 'normal', label: 'KBM berjalan normal' },
]

const IMPACT_LABELS = Object.fromEntries(
  IMPACT_OPTIONS.map((option) => [option.value, option.label]),
) as Record<CalendarEventImpact, string>

export function defaultImpactForCategory(category: CalendarEventCategory): CalendarEventImpact {
  if (category === 'libur') return 'holiday'
  if (category === 'ujian') return 'exam_mode'
  return 'non_regular'
}

export function impactLabel(
  impact: string | null | undefined,
  category: CalendarEventCategory,
): string {
  if (impact && impact in IMPACT_LABELS) return IMPACT_LABELS[impact as CalendarEventImpact]
  return IMPACT_LABELS[defaultImpactForCategory(category)]
}

export function effectiveImpact(
  impact: string | null | undefined,
  category: CalendarEventCategory,
): CalendarEventImpact {
  if (impact && impact in IMPACT_LABELS) return impact as CalendarEventImpact
  return defaultImpactForCategory(category)
}

export function timeRangeLabel(start: string | null, end: string | null): string {
  if (!start) return ''
  const from = start.slice(0, 5)
  return end ? `${from} - ${end.slice(0, 5)}` : from
}
