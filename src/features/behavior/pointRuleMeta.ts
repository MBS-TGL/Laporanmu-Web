/** Aturan poin dipakai tabel dan kartu ponsel, jadi format & warna tinggal di sini. */

export function formatPoints(points: number): string {
  return points > 0 ? `+${points}` : `${points}`
}

// Warna poin bertingkat: positif hijau; negatif merah >=20, orange >=10, gold sisanya
export function pointTagColor(points: number): string {
  if (points > 0) return 'green'
  const abs = Math.abs(points)
  if (abs >= 20) return 'red'
  if (abs >= 10) return 'orange'
  return 'gold'
}
