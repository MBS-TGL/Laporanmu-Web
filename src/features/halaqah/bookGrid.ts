import dayjs, { type Dayjs } from 'dayjs'
import type { TahfidzRecord } from './types'

/** Satu sel buku prestasi = gabungan setoran satu santri pada satu hari. */
export interface BookCell {
  ziyadah: string[]
  murojaah: string[]
  /** Keterangan (surah + ayat + catatan) dipisah koma. */
  ziyadahNote: string[]
  murojaahNote: string[]
  ids: string[]
  /** ID setoran yang belum diparaf (untuk aksi paraf sisa). */
  pendingIds: string[]
  /** Status lunas: semua setoran hari itu sudah diparaf. */
  verified: boolean
  /** Nama pemaraf, tanpa duplikat. */
  verifierNames: string[]
}

export const EMPTY_BOOK_CELL: BookCell = {
  ziyadah: [],
  murojaah: [],
  ziyadahNote: [],
  murojaahNote: [],
  ids: [],
  pendingIds: [],
  verified: false,
  verifierNames: [],
}

/** Ringkas satu setoran menjadi teks pendek: "Al-Baqarah 1-5" atau surah saja. */
export function describeRecord(record: TahfidzRecord): string {
  const ayah =
    record.from_ayat && record.to_ayat
      ? `${record.from_ayat}-${record.to_ayat}`
      : record.from_ayat
        ? `${record.from_ayat}`
        : ''
  return ayah ? `${record.surah} ${ayah}` : record.surah
}

/** Peta santri -> tanggal -> sel ringkas. */
export function buildBookGrid(records: TahfidzRecord[]): Map<string, Map<string, BookCell>> {
  const map = new Map<string, Map<string, BookCell>>()
  
  for (const record of records) {
    const studentId = record.student_id
    const byDate = map.get(studentId) ?? new Map<string, BookCell>()
    const date = record.recorded_at.slice(0, 10)
    const cell = byDate.get(date) ?? { 
      ziyadah: [], 
      murojaah: [], 
      ziyadahNote: [], 
      murojaahNote: [], 
      ids: [], 
      pendingIds: [], 
      verified: true, // kebalikannya: false bila ada satu pun yang belum diparaf
      verifierNames: [] 
    }

    const bucket = record.kind === 'ziyadah' ? cell.ziyadah : cell.murojaah
    const noteBucket = record.kind === 'ziyadah' ? cell.ziyadahNote : cell.murojaahNote
    
    bucket.push(describeRecord(record))
    if (record.note?.trim()) noteBucket.push(record.note.trim())
    
    cell.ids.push(record.id)
    
    if (record.verified_at) {
      if (record.verifier?.name) {
        if (!cell.verifierNames.includes(record.verifier.name)) {
          cell.verifierNames.push(record.verifier.name)
        }
      }
    } else {
      cell.verified = false
      cell.pendingIds.push(record.id)
    }

    byDate.set(date, cell)
    map.set(studentId, byDate)
  }

  return map
}

export interface BookDay {
  key: number
  day: number
  date: Dayjs
  cell: BookCell
  isToday: boolean
  isFuture: boolean
}

/** Baris harian untuk tampilan satu santri. */
export function buildBookDays(
  period: Dayjs,
  studentId: string | undefined,
  grid: Map<string, Map<string, BookCell>>
): BookDay[] {
  const byDate = studentId ? grid.get(studentId) : undefined
  const now = dayjs()
  const daysInMonth = period.daysInMonth()
  const list: BookDay[] = []

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = period.date(day)
    list.push({
      key: day,
      day,
      date,
      cell: byDate?.get(date.format('YYYY-MM-DD')) ?? EMPTY_BOOK_CELL,
      isToday: date.isSame(now, 'day'),
      isFuture: date.isAfter(now, 'day'),
    })
  }
  return list
}

export interface BookStats {
  days: number
  ziyadah: number
  murojaah: number
  verifiedDays: number
  pendingDays: number
}

/** Hitung statistik dari baris hari yang terlihat. */
export function computeBookStats(days: BookDay[]): BookStats {
  let activeDays = 0
  let ziyadah = 0
  let murojaah = 0
  let verifiedDays = 0

  for (const { cell } of days) {
    if (cell.ids.length === 0) continue
    activeDays += 1
    ziyadah += cell.ziyadah.length
    murojaah += cell.murojaah.length
    if (cell.verified) verifiedDays += 1
  }

  return {
    days: activeDays,
    ziyadah,
    murojaah,
    verifiedDays,
    pendingDays: activeDays - verifiedDays,
  }
}

export function initialsOf(name: string): string {
  if (!name) return '?'
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
}
