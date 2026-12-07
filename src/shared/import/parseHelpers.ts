/**
 * Primitif pemetaan kolom impor yang dipakai semua modul (dorms, extracurricular,
 * students, health, leave-permit, teachers, gate, schedules). Dulu disalin
 * byte-for-byte di tiap `xImportParse.ts`; sekarang satu sumber.
 *
 * Modul domain tetap mengekspor `autoMatch` versi tipis yang memanggil
 * `matchHeaders` dengan `FIELDS`-nya sendiri, karena test & pemanggil lama
 * mengimpor dari file domain.
 */

/** Definisi kolom minimum yang dibutuhkan pencocokan otomatis. */
export interface MatchField<TKey extends string = string> {
  key: TKey
  label?: string
  aliases: readonly string[]
}

/** Header → bentuk normal untuk pencocokan (hapus BOM, lowercase, non-alfanumerik → spasi). */
export function normHeader(value: string): string {
  return value
    .replace(/^\ufeff/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * Cocokkan header tabel ke kolom domain. Tiap header hanya dipakai sekali.
 * `includeLabel` default true (cocokkan key + label + alias); modul yang hanya
 * ingin key + alias (mis. teachers, schedules) mengirim `false` agar perilaku
 * lama tidak berubah.
 */
export function matchHeaders<TKey extends string>(
  headers: string[],
  fields: readonly MatchField<TKey>[],
  opts: { includeLabel?: boolean } = {},
): Partial<Record<TKey, number>> {
  const includeLabel = opts.includeLabel ?? true
  const normalized = headers.map(normHeader)
  const used = new Set<number>()
  const mapping: Partial<Record<TKey, number>> = {}
  for (const field of fields) {
    const names = new Set(
      [
        field.key,
        ...(includeLabel && field.label ? [field.label] : []),
        ...field.aliases,
      ].map(normHeader),
    )
    const index = normalized.findIndex((h, i) => !used.has(i) && names.has(h))
    if (index >= 0) {
      mapping[field.key] = index
      used.add(index)
    }
  }
  return mapping
}

/** Indeks kolom (0-based) → huruf kolom Excel (A, B, ..., Z, AA, ...). */
export function columnLetter(index: number): string {
  let n = index
  let letters = ''
  do {
    letters = String.fromCharCode(65 + (n % 26)) + letters
    n = Math.floor(n / 26) - 1
  } while (n >= 0)
  return letters
}

/** Ambil maksimal dua nilai tidak kosong dari sebuah kolom (sampel preview mapping). */
export function sampleValues(rows: string[][], index?: number): string[] {
  if (index === undefined) return []
  const values: string[] = []
  for (const row of rows) {
    const v = row[index]?.trim()
    if (v) values.push(v)
    if (values.length === 2) break
  }
  return values
}

/** Urut alami buatan manusia: "Kamar 2" sebelum "Kamar 10". */
export function byNaturalOrder(a: string, b: string): number {
  return a.localeCompare(b, 'id', { numeric: true })
}
