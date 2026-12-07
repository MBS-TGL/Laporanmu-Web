/**
 * Aturan penilaian halaqah per surat — murni, tanpa I/O, bisa dites.
 *
 * Ambang predikat (disetujui pemilik produk):
 *   Mumtaz       92–100
 *   Jayyid Jiddan 84–91
 *   Jayyid        75–83
 *   Maqbul        61–74
 *   Dha'if         0–60
 *
 * JANGAN memakai ulang `QUALITY_META` (types.ts) untuk makharijul/tajwid:
 * labelnya "Sangat Baik / Baik / Perlu Perbaikan" dan ambangnya tidak sama
 * dengan predikat hafalan. Mencampur keduanya membuat rapor cetak menampilkan
 * dua skala berbeda dengan nama serupa. Definisikan sendiri di sini.
 */

// ─── Predikat hafalan per surat ─────────────────────────────────────────────

export type HafalanPredicate = 'mumtaz' | 'jayyid_jiddan' | 'jayyid' | 'maqbul' | 'dhaif'

export interface HafalanPredicateMeta {
  /** Batas bawah persentase (inklusif). */
  min: number
  label: string
  arab: string
  /** Kata sifat untuk draf narasi, huruf kecil. */
  narasi: string
}

export const HAFALAN_PREDICATE_META: Record<HafalanPredicate, HafalanPredicateMeta> = {
  mumtaz: { min: 92, label: 'Mumtaz', arab: 'ممتاز', narasi: 'sangat baik' },
  jayyid_jiddan: { min: 84, label: 'Jayyid Jiddan', arab: 'جيد جدا', narasi: 'baik' },
  jayyid: { min: 75, label: 'Jayyid', arab: 'جيد', narasi: 'cukup' },
  maqbul: { min: 61, label: 'Maqbul', arab: 'مقبول', narasi: 'perlu perbaikan' },
  dhaif: { min: 0, label: "Dha'if", arab: 'ضعيف', narasi: 'perlu bimbingan' },
}

/** Urutan dari tertinggi ke terendah, dipakai untuk tabel kriteria di rapor. */
export const HAFALAN_PREDICATE_ORDER: HafalanPredicate[] = [
  'mumtaz',
  'jayyid_jiddan',
  'jayyid',
  'maqbul',
  'dhaif',
]

/** Persentase hafalan: (jumlah ayat - ayat salah) / jumlah ayat x 100. */
export function hafalanPercent(ayatTotal: number, ayatWrong: number): number {
  if (!Number.isFinite(ayatTotal) || ayatTotal <= 0) return 0
  const wrong = Number.isFinite(ayatWrong) ? Math.min(Math.max(ayatWrong, 0), ayatTotal) : 0
  return Math.round(((ayatTotal - wrong) / ayatTotal) * 1000) / 10
}

/** Predikat dari persentase. `null` bila persentase bukan angka. */
export function hafalanPredicate(percent: number | null | undefined): HafalanPredicate | null {
  if (percent === null || percent === undefined || Number.isNaN(percent)) return null
  for (const key of HAFALAN_PREDICATE_ORDER) {
    if (percent >= HAFALAN_PREDICATE_META[key].min) return key
  }
  return 'dhaif'
}

// ─── Aturan "Mengulang" ────────────────────────────────────────────────────

/**
 * Batas predikat setelah santri mengulang satu surat.
 *
 * Aturan dari panduan sekolah: santri berpredikat Dha'if wajib mengulang; setelah
 * mengulang, predikatnya dibatasi maksimal Maqbul untuk SMP dan Jayyid untuk SMA.
 * Tanpa batas ini, "mengulang" tidak punya akibat apa pun pada rapor.
 */
export const REPEAT_CAP: Record<'smp' | 'sma', HafalanPredicate> = {
  smp: 'maqbul',
  sma: 'jayyid',
}

/**
 * Level dari `grade` atau nama kelas (7-9 SMP, 10-12 SMA). Dipakai layar
 * penilaian maupun cetak rapor, supaya keduanya tidak menjawab berbeda.
 *
 * Nama kelas seperti "9C Reguler" atau "10A" dibaca dari angka di awalannya;
 * nama tanpa angka ditolak (`null`) alih-alih ditebak SMP, karena menebak akan
 * menurunkan predikat santri tanpa alasan.
 */
export function levelOfGrade(grade: string | null | undefined): 'smp' | 'sma' | null {
  if (grade === null || grade === undefined) return null
  const text = String(grade).trim()
  if (!text) return null
  const n = Number(text) || Number((text.match(/\d{1,2}/) ?? [])[0])
  if (n >= 7 && n <= 9) return 'smp'
  if (n >= 10 && n <= 12) return 'sma'
  return null
}

const RANK: Record<HafalanPredicate, number> = {
  mumtaz: 5,
  jayyid_jiddan: 4,
  jayyid: 3,
  maqbul: 2,
  dhaif: 1,
}

/**
 * Predikat akhir satu surat setelah memperhitungkan "Mengulang".
 *
 * - Tanpa `repeated`, atau tanpa `level`: predikat apa adanya.
 * - Dengan `repeated`: predikat tidak boleh lebih tinggi dari batas level.
 *   Mengulang TIDAK menurunkan predikat yang sudah di bawah batas.
 *
 * `level` dibiarkan `null` bila kelas tidak diketahui; lebih baik tidak membatasi
 * daripada salah menebak SMP/SMA.
 */
export function effectivePredicate(
  percent: number | null | undefined,
  args: { repeated?: boolean; level?: 'smp' | 'sma' | null } = {},
): HafalanPredicate | null {
  const base = hafalanPredicate(percent)
  if (!base) return null
  if (!args.repeated || !args.level) return base
  const cap = REPEAT_CAP[args.level]
  return RANK[base] > RANK[cap] ? cap : base
}

// ─── Skor ujian tajwid ─────────────────────────────────────────────────────

export type TajwidPredicate = 'very_good' | 'good' | 'fair' | 'needs_guidance'

export const TAJWID_PREDICATE_META: Record<
  TajwidPredicate,
  { min: number; max: number; label: string; color: string }
> = {
  very_good: { min: 81, max: 100, label: 'Sangat Baik', color: 'green' },
  good: { min: 41, max: 80, label: 'Baik', color: 'blue' },
  fair: { min: 11, max: 40, label: 'Cukup Baik', color: 'orange' },
  needs_guidance: { min: 0, max: 10, label: 'Perlu Bimbingan', color: 'red' },
}

export const TAJWID_PREDICATE_ORDER: TajwidPredicate[] = [
  'very_good',
  'good',
  'fair',
  'needs_guidance',
]

/** Skor = jumlah benar / total hukum x 100, dibulatkan. */
export function tajwidPercent(total: number | null, correct: number | null): number | null {
  if (total === null || correct === null) return null
  if (!Number.isFinite(total) || total <= 0) return null
  const safeCorrect = Math.min(Math.max(Number(correct) || 0, 0), total)
  return Math.round((safeCorrect / total) * 100)
}

export function tajwidPredicate(percent: number | null | undefined): TajwidPredicate | null {
  if (percent === null || percent === undefined || Number.isNaN(percent)) return null
  if (percent >= TAJWID_PREDICATE_META.very_good.min) return 'very_good'
  if (percent >= TAJWID_PREDICATE_META.good.min) return 'good'
  if (percent >= TAJWID_PREDICATE_META.fair.min) return 'fair'
  return 'needs_guidance'
}

// ─── Mutu per surat (makharijul huruf & tajwid) ────────────────────────────

export type AssessmentGrade = 'very_good' | 'good' | 'fair'

export const ASSESSMENT_GRADE_META: Record<AssessmentGrade, { label: string; color: string }> = {
  very_good: { label: 'Sangat Baik', color: 'green' },
  good: { label: 'Baik', color: 'blue' },
  fair: { label: 'Cukup Baik', color: 'orange' },
}

export const ASSESSMENT_GRADE_ORDER: AssessmentGrade[] = ['very_good', 'good', 'fair']

// ─── Kelengkapan rapor ─────────────────────────────────────────────────────

export interface CompletenessInput {
  items: {
    makharijul: AssessmentGrade | null
    tajwid_grade: AssessmentGrade | null
  }[]
  tafhizh_comment?: string | null
  tajwid_comment?: string | null
}

export interface CompletenessCheck {
  key: 'hafalan' | 'makharijul' | 'tajwid' | 'catatan_tahfizh' | 'catatan_tajwid'
  label: string
  done: boolean
}

const filled = (value: string | null | undefined) => Boolean(value && value.trim())

/**
 * Lima poin kelengkapan, sama seperti checklist di referensi. "Hafalan
 * dinilai" dan mutu per surat hanya bisa lengkap bila ada minimal satu surat.
 */
export function assessmentCompleteness(input: CompletenessInput): CompletenessCheck[] {
  const { items } = input
  const hasItems = items.length > 0
  return [
    { key: 'hafalan', label: 'Hafalan dinilai', done: hasItems },
    {
      key: 'makharijul',
      label: 'Makharijul huruf',
      done: hasItems && items.every((i) => Boolean(i.makharijul)),
    },
    {
      key: 'tajwid',
      label: 'Tajwid per surat',
      done: hasItems && items.every((i) => Boolean(i.tajwid_grade)),
    },
    { key: 'catatan_tahfizh', label: 'Catatan tahfizh', done: filled(input.tafhizh_comment) },
    { key: 'catatan_tajwid', label: 'Catatan tajwid', done: filled(input.tajwid_comment) },
  ]
}

/** Persentase kelengkapan 0..100, dipakai progress ring dan tombol selesai. */
export function completenessPercent(checks: CompletenessCheck[]): number {
  if (checks.length === 0) return 0
  return Math.round((checks.filter((c) => c.done).length / checks.length) * 100)
}

// ─── Draf narasi (murni, tanpa model) ──────────────────────────────────────

export interface NarrationContext {
  adabComment?: string | null
  predicate?: HafalanPredicate | null
  tasmiNote?: string | null
  material?: string | null
  /** Panggilan santri di narasi, mis. "Shafiya". Boleh kosong. */
  callName?: string | null
}

/** "memiliki adab..." -> "memiliki adab..." tanpa memotong huruf, hanya rapikan spasi. */
const tidy = (value: string) => value.trim().replace(/\s+/g, ' ')

/**
 * Susun kalimat dari potongan yang benar-benar diisi guru. Potongan kosong
 * dibuang; tidak ada penilaian yang dikarang saat data tidak ada.
 */
function joinSentences(clauses: string[]): string {
  const clean = clauses.map((c) => tidy(c).replace(/[.,;]+$/, '')).filter(Boolean)
  if (clean.length === 0) return ''
  const body = clean.join(', ')
  return `${body.charAt(0).toUpperCase()}${body.slice(1)}.`
}

/**
 * Draf narasi tahfizh. Alur: pembuka -> adab (bila diisi) -> predikat hafalan
 * -> rincian tasmi' -> penutup doa.
 */
export function buildTahfizhNarration(ctx: NarrationContext): string {
  const adab = ctx.adabComment?.trim()
  const predicate = ctx.predicate ?? null
  const narasi = predicate ? HAFALAN_PREDICATE_META[predicate].narasi : null

  const clauses = ['Alhamdulillah']
  if (adab) clauses.push(adab)
  if (narasi) clauses.push(`Ananda memiliki hafalan yang ${narasi}`)
  if (predicate && predicate !== 'mumtaz') {
    clauses.push('perlu terus memperbaiki bacaan sesuai arahan guru')
  }
  const tasmi = ctx.tasmiNote?.trim()
  if (tasmi) clauses.push(`rincian tasmi' ${tasmi}`)

  const opening = joinSentences(clauses)
  return `${opening} Semoga Allah memudahkan Ananda untuk terus menambah hafalan baru dan memuraja'ah hafalan lamanya. Barakallahu fik.`
}

/**
 * Draf narasi tajwid. Materi hanya disebut bila guru mencatatnya; tanpa
 * materi, kalimat tidak mengarang topik yang tidak diajarkan.
 */
export function buildTajwidNarration(ctx: NarrationContext): string {
  const adab = ctx.adabComment?.trim()
  const material = ctx.material?.trim()

  const clauses = ['Alhamdulillah']
  if (adab) clauses.push(adab)
  if (material) {
    clauses.push(`Ananda telah mempelajari ${material}`)
    clauses.push("serta mempraktikkannya dalam membaca Al-Qur'an")
  } else {
    clauses.push("Ananda telah mengikuti halaqah tajwid")
  }

  const opening = joinSentences(clauses)
  return `${opening} Semoga Allah memudahkan Ananda memperbaiki bacaan sesuai kaidah tajwid. Barakallahu fik.`
}
