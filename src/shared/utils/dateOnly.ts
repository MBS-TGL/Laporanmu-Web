/**
 * Tanggal LOKAL dalam format `YYYY-MM-DD`.
 *
 * `Date.prototype.toISOString()` selalu memakai UTC. Di Indonesia (UTC+7)
 * pukul 00:00–06:59 lokal masih tanggal KEMARIN di UTC, sehingga
 * `toISOString().slice(0, 10)` memberi tanggal yang salah untuk kolom `date`:
 *
 *  - pengembalian buku tercatat sehari lebih awal, dan dendanya ikut salah;
 *  - akun simpanan yang ditutup pagi tercatat kemarin;
 *  - batas akhir bulan menjadi tanggal 30 padahal bulannya 31 hari;
 *  - grafik tren 14 hari bergeser satu hari dari data `reported_at`.
 *
 * Untuk kolom `timestamptz` tetap gunakan `toISOString()` — di sana zona waktu
 * memang disimpan. Dijaga oleh `src/shared/dateOnly.test.ts`.
 */
export function localDateOnly(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Tanggal UTC `YYYY-MM-DD` — HANYA untuk aritmetika yang memang berbasis UTC
 * (mis. perhitungan awal minggu yang sudah memakai `getUTCDay`/`setUTCDate`
 * supaya hasilnya tidak bergantung zona waktu mesin).
 *
 * Jangan pakai ini untuk mengisi atau membandingkan kolom `date` biasa;
 * gunakan `localDateOnly`.
 */
export function utcDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/**
 * Batas atas INKLUSIF untuk kolom `timestamptz` yang difilter dengan tanggal.
 *
 * `.lte('occurred_at', '2026-12-10')` berarti `< 2026-12-10 00:00`, sehingga
 * seluruh aktivitas hari itu hilang dari laporan. Nilai yang sudah memuat jam
 * (mis. hasil `dayjs().endOf('day').format()`) dibiarkan apa adanya.
 *
 * Tanpa offset, sama seperti `gte` pada query yang sama — jadi batas atas dan
 * bawah tetap konsisten satu sama lain.
 */
export function endOfDayInclusive(value: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T23:59:59.999` : value
}
