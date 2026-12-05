import type { LetterType } from './types'

export const NUMBER_PLACEHOLDERS = [
  { token: '{seq:3}', label: 'Urutan 3 digit (001)' },
  { token: '{seq}', label: 'Urutan tanpa padding (1)' },
  { token: '{code}', label: 'Kode jenis surat (SKET, ST)' },
  { token: '{unit}', label: 'Kode unit' },
  { token: '{roman_month}', label: 'Bulan angka Romawi' },
  { token: '{month}', label: 'Bulan 2 digit' },
  { token: '{year}', label: 'Tahun 4 digit' },
] as const

export const ROMAN_MONTHS = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
] as const

export interface NumberParts {
  seq: number
  code: string
  unit: string
  month: number
  year: number
}

/**
 * Rakit nomor dari format. **Cermin** dari `next_letter_number()` di DB,
 * dipakai untuk pratinjau di tab Penomoran tanpa memanggil RPC.
 *
 * Keunikan hanya butuh `{seq}`: urutan dinaikkan per aturan (satu aturan =
 * satu jenis surat) per periode, jadi satu urutan tidak mungkin muncul dua
 * kali. Format tanpa `{seq}` ditambahi `-{seq}`, tidak lebih.
 */
export function formatLetterNumber(format: string, parts: NumberParts): string {
  const template = format.includes('{seq') ? format : `${format}-{seq}`
  const roman = ROMAN_MONTHS[Math.min(Math.max(parts.month, 1), 12) - 1]

  return template
    .replaceAll('{seq:3}', String(parts.seq).padStart(3, '0'))
    .replaceAll('{seq}', String(parts.seq))
    .replaceAll('{code}', parts.code)
    .replaceAll('{unit}', parts.unit)
    .replaceAll('{roman_month}', roman)
    .replaceAll('{month}', String(parts.month).padStart(2, '0'))
    .replaceAll('{year}', String(parts.year))
}

/** Kunci periode penghitung, mengikuti `reset_period` aturan. */
export function periodKey(resetPeriod: 'year' | 'month' | 'never', date: Date): string {
  if (resetPeriod === 'month') {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  }
  if (resetPeriod === 'year') return String(date.getFullYear())
  return 'all'
}

/** Aturan yang berlaku untuk satu jenis surat. */
export function pickRuleId(
  rules: { id: string; letter_type: LetterType }[] | undefined,
  type: LetterType,
): string | undefined {
  return (rules ?? []).find((rule) => rule.letter_type === type)?.id
}

/** Format dianggap sah bila minimal memuat penanda urutan. */
export function isValidFormat(format: string): boolean {
  return format.trim().includes('{seq')
}
