/**
 * Peringkat kelas untuk rapor Ujian Tulis.
 *
 * Memakai peringkat kompetisi (1, 2, 2, 4): nilai rata-rata yang sama mendapat
 * peringkat yang sama, dan peringkat berikutnya melompat sesuai jumlah santri
 * bernilai sama. Santri tanpa rata-rata tidak diberi peringkat.
 */
export function rankAverages(
  entries: readonly { id: string; average: number | null }[],
): Map<string, number> {
  const scored = entries.filter(
    (entry): entry is { id: string; average: number } =>
      typeof entry.average === 'number' && Number.isFinite(entry.average),
  )
  scored.sort((a, b) => b.average - a.average)

  const ranks = new Map<string, number>()
  let previousAverage: number | null = null
  let previousRank = 0
  scored.forEach((entry, index) => {
    const rank = previousAverage !== null && entry.average === previousAverage ? previousRank : index + 1
    ranks.set(entry.id, rank)
    previousAverage = entry.average
    previousRank = rank
  })
  return ranks
}
