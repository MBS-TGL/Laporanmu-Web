import { SURAHS, surahByNumber, type Surah } from '../../shared/constants/quran'
import { juzRange } from './juz'

/**
 * Klien teks Al-Qur'an — fawazahmed0/quran-api lewat jsDelivr CDN.
 *
 * Kenapa API pihak ketiga: teks suci tidak boleh digenerate atau disimpan
 * hasil salinan yang tidak bisa diverifikasi. Metadata (jumlah ayat, nama)
 * tetap dari DB kita; hanya TEKS yang diambil saat dibuka.
 *
 * Tiga hal yang mudah salah dan sudah ditangani di sini:
 * 1. Bentuk respons BERBEDA: surah penuh -> {chapter: [...]}, satu ayat ->
 *    {chapter: n, verse: m, text}. Keduanya dinormalisasi.
 * 2. `pages` dari quran.com adalah nomor HALAMAN mushaf (1..604), bukan juz.
 *    Juz dihitung lewat tabel batas halaman di `juz.ts` — bukan `ceil(p/20)`,
 *    yang menghasilkan juz 31 untuk halaman 604.
 * 3. Kegagalan jaringan harus jadi error yang bisa ditampilkan, bukan
 *    halaman kosong.
 */

const BASE = 'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions'
const QURAN_COM = 'https://api.quran.com/api/v4'

/** Teks Arab Utsmani Hafs — edisi yang dipakai mushaf standar Indonesia. */
export const ARABIC_EDITION = 'ara-quranuthmanihaf'
/** Terjemahan Kemenag RI (Indonesian Islamic Affairs Ministry). */
export const TRANSLATION_EDITION = 'ind-indonesianislam'
/** Transliterasi Latin resmi (edisi `-la`). */
export const TRANSLITERATION_EDITION = 'ara-quran-la'

/** Rekaman murottal: 3 digit surah + 3 digit ayat, mis. 001002. */
export function audioUrl(surah: number, ayat: number): string {
  const s = String(surah).padStart(3, '0')
  const a = String(ayat).padStart(3, '0')
  return `https://everyayah.com/data/Alafasy_128kbps/${s}${a}.mp3`
}

export interface Ayat {
  number: number
  arabic: string
  translation: string
  transliteration: string
}

interface RawAyat {
  chapter: number
  verse: number
  text: string
}

/** Normalisasi: endpoint ayat tunggal mengembalikan objek, bukan array. */
function toArray(payload: unknown): RawAyat[] {
  const chapter = (payload as { chapter?: unknown } | null)?.chapter
  if (Array.isArray(chapter)) return chapter as RawAyat[]
  if (chapter && typeof chapter === 'object') return [chapter as RawAyat]
  return []
}

async function fetchEdition(edition: string, surah: number, signal?: AbortSignal) {
  const res = await fetch(`${BASE}/${edition}/${surah}.min.json`, { signal })
  if (!res.ok) {
    throw new Error(`Gagal memuat teks (${res.status}). Periksa koneksi lalu coba lagi.`)
  }
  return toArray(await res.json())
}

/** Jumlah ayat yang diharapkan menurut katalog lokal — untuk memeriksa hasil. */
export function expectedAyatCount(surah: number): number | undefined {
  return surahByNumber(surah)?.ayatCount
}

export interface ChapterMeta {
  /** Arti nama surah resmi, mis. "Sapi Betina". */
  meaning: string
  /** Rentang juz, mis. "1–3". */
  juz: string
}

/**
 * Arti nama + rentang juz dari quran.com (terjemahan Indonesia resmi).
 * `pages` di API itu nomor HALAMAN mushaf (1..604), bukan juz — juz dihitung
 * sebagai ceil(page / 20).
 */
export async function fetchChapters(signal?: AbortSignal): Promise<Record<number, ChapterMeta>> {
  const res = await fetch(`${QURAN_COM}/chapters?language=id`, { signal })
  if (!res.ok) throw new Error(`Gagal memuat info surah (${res.status})`)
  const json = (await res.json()) as {
    chapters?: { id: number; pages: number[]; translated_name?: { name: string } }[]
  }
  const out: Record<number, ChapterMeta> = {}
  for (const c of json.chapters ?? []) {
    out[c.id] = {
      meaning: c.translated_name?.name ?? '',
      juz: juzRange(c.pages),
    }
  }
  return out
}

/**
 * Ambil satu surah lengkap: Arab + terjemahan + transliterasi, digabung per
 * nomor ayat. Ayat yang hilang di salah satu edisi tetap ditampilkan dengan
 * sisi kosong, bukan dibuang — lebih baik terlihat tidak lengkap daripada
 * tampak utuh.
 */
export async function fetchSurah(
  surah: number,
  signal?: AbortSignal,
): Promise<{ surah: Surah | undefined; ayat: Ayat[] }> {
  const [arabic, translation, transliteration] = await Promise.all([
    fetchEdition(ARABIC_EDITION, surah, signal),
    fetchEdition(TRANSLATION_EDITION, surah, signal),
    // Transliterasi opsional: kegagalan tidak boleh mengosongkan halaman.
    fetchEdition(TRANSLITERATION_EDITION, surah, signal).catch(() => [] as RawAyat[]),
  ])

  const byVerse = new Map<number, Ayat>()
  const ensure = (verse: number) => {
    let row = byVerse.get(verse)
    if (!row) {
      row = { number: verse, arabic: '', translation: '', transliteration: '' }
      byVerse.set(verse, row)
    }
    return row
  }

  for (const row of arabic) ensure(row.verse).arabic = row.text
  for (const row of translation) ensure(row.verse).translation = row.text
  for (const row of transliteration) ensure(row.verse).transliteration = row.text

  const ayat = [...byVerse.values()].sort((a, b) => a.number - b.number)
  return { surah: surahByNumber(surah), ayat }
}

/** Daftar surah untuk halaman baca — selalu dari katalog lokal (tanpa jaringan). */
export function surahList(): Surah[] {
  return SURAHS
}
