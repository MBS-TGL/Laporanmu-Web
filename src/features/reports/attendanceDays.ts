import dayjs, { type Dayjs } from 'dayjs'

/**
 * Ubah `days` jsonb absensi ({ "1": "H", "31": "A" }) menjadi tanggal nyata.
 * Kunci hari dihitung dari awal bulan, bukan `date(31)`, karena dayjs
 * meluberkan tanggal 31 ke bulan berikutnya pada bulan 30 hari.
 * Kunci di luar jumlah hari bulan itu dibuang.
 */
export function attendanceDates(
  year: number,
  month: number,
  days: Record<string, string> | null | undefined,
): { date: Dayjs; status: string }[] {
  if (!days) return []
  const monthStart = dayjs(`${year}-${String(month).padStart(2, '0')}-01`)
  if (!monthStart.isValid()) return []

  const out: { date: Dayjs; status: string }[] = []
  for (const [day, status] of Object.entries(days)) {
    const dayNumber = Number(day)
    if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 31) continue
    const date = monthStart.add(dayNumber - 1, 'day')
    if (date.month() !== monthStart.month()) continue
    out.push({ date, status })
  }
  return out.sort((a, b) => a.date.valueOf() - b.date.valueOf())
}
