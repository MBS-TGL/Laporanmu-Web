/**
 * Saring baris dengan kata kunci, tanpa peduli huruf besar/kecil.
 *
 * `toText` menentukan teks yang ikut dicari. Tanpa itu hanya `name` yang
 * dicocokkan. QrPointsTab butuh kategori ikut dicari, jadi memakai `toText`
 * alih-alih menduplikasi logika filter.
 */
export function filterByName<T extends { name: string }>(
  rows: T[],
  query: string,
  toText?: (row: T) => string,
): T[] {
  const q = query.trim().toLowerCase()
  if (!q) return rows
  return rows.filter((row) => (toText ? toText(row) : row.name).toLowerCase().includes(q))
}
