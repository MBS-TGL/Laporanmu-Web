import type { ItemCondition } from './types'

export const CONDITION_OPTIONS: { value: ItemCondition; label: string }[] = [
  { value: 'good', label: 'Baik' },
  { value: 'light_damaged', label: 'Rusak Ringan' },
  { value: 'heavy_damaged', label: 'Rusak Berat' },
  { value: 'lost', label: 'Hilang' },
]

/** Warna tag kondisi. Satu sumber untuk tabel dan kartu ponsel. */
export const CONDITION_COLORS: Record<ItemCondition, string> = {
  good: 'green',
  light_damaged: 'gold',
  heavy_damaged: 'orange',
  lost: 'red',
}

export function conditionLabel(value: ItemCondition): string {
  return CONDITION_OPTIONS.find((c) => c.value === value)?.label ?? value
}
