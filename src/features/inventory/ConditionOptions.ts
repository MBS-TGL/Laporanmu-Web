import type { ItemCondition } from './types'

export const CONDITION_OPTIONS: { value: ItemCondition; label: string }[] = [
  { value: 'good', label: 'Baik' },
  { value: 'light_damaged', label: 'Rusak Ringan' },
  { value: 'heavy_damaged', label: 'Rusak Berat' },
  { value: 'lost', label: 'Hilang' },
]
