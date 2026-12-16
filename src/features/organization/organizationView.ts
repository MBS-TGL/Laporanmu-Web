export const STRUCTURE_VIEW_PARAM = 'sview'
export const ASSIGNMENT_VIEW_PARAM = 'aview'

export const STRUCTURE_VIEW_KEYS = ['cards', 'chart'] as const
export type StructureView = (typeof STRUCTURE_VIEW_KEYS)[number]

export const ASSIGNMENT_VIEW_KEYS = ['active', 'employee', 'history'] as const
export type AssignmentView = (typeof ASSIGNMENT_VIEW_KEYS)[number]

export const EMPLOYEE_SEARCH_PARAM = 'orang_q'
export const HISTORY_SEARCH_PARAM = 'riwayat_q'
export const HISTORY_YEAR_PARAM = 'riwayat_thn'
export const ACTIVE_ASSIGNMENTS_SEARCH_PARAM = 'tugas_q'

/** Nilai URL yang tidak dikenal jatuh ke tampilan bawaan, bukan panel kosong. */
export function normalizeView<T extends string>(
  value: string | null | undefined,
  keys: readonly T[],
  fallback: T,
): T {
  if (value && (keys as readonly string[]).includes(value)) return value as T
  return fallback
}
