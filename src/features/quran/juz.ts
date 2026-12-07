/**
 * Batas halaman awal tiap juz pada mushaf Madani (604 halaman).
 *
 * Kenapa tabel, bukan rumus `ceil(page/20)`: juz TIDAK tepat 20 halaman.
 * Contoh nyata: halaman 604 (An-Nas) menghasilkan juz 31 dengan rumus itu,
 * padahal juz maksimal 30. Tabel ini menghilangkan kelas kesalahan tersebut.
 *
 * Sumber: pembagian juz standar mushaf Madani.
 */
const JUZ_START_PAGE: readonly number[] = [
  1, 22, 42, 62, 82, 102, 121, 142, 162, 182,
  201, 222, 242, 262, 282, 302, 322, 342, 362, 382,
  402, 422, 442, 462, 482, 502, 522, 542, 562, 582,
]

/** Juz (1..30) untuk satu nomor halaman mushaf. */
export function juzOfPage(page: number): number {
  for (let i = JUZ_START_PAGE.length - 1; i >= 0; i--) {
    if (page >= JUZ_START_PAGE[i]) return i + 1
  }
  return 1
}

/** Rentang juz satu surah, mis. "1–3" atau "30". */
export function juzRange(pages: readonly number[] | undefined): string {
  const first = pages?.[0] ?? 1
  const last = pages?.[1] ?? first
  const a = juzOfPage(first)
  const b = Math.max(a, juzOfPage(last))
  return a === b ? String(a) : `${a}–${b}`
}
