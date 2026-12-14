import type { ReportCardType, SemesterType } from './types'

export const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

export const SEMESTER_LABEL: Record<1 | 2, string> = {
  1: 'Semester 1 (Ganjil)',
  2: 'Semester 2 (Genap)',
}

export const REPORT_CARD_TYPE_LABEL: Record<ReportCardType, string> = {
  monthly: 'Rapor Bulanan',
  pondok_oral: 'Rapor Ujian Lisan',
  pondok_subject: 'Rapor Ujian Tulis',
  general: 'Rapor Umum',
}

export const BULANAN_MAX_SCORE = 9
export const SEMESTER_MAX_SCORE = 100
export const SEMESTER_KKM = 50

export interface Criterion {
  key: string
  /** Nama resmi panjang: dipakai kertas raport, ekspor, dan form isian. */
  label: string
  /** Label ringkas untuk header kolom layar yang sempit (fallback: label). */
  shortLabel?: string
  desc?: string
}

// Ujian Pondok (Lisan) mengikuti file Excel RAPORT_LISAN_PAS:
// - Boarding: 7 materi hafalan (termasuk Tuhfatul Athfal) + 5 juz tahfidz (30-26) = 12 baris.
// - Reguler: 6 materi (tanpa Tuhfatul Athfal) + 5 juz = 11 baris.
// Kedua program memakai 5 baris Juz 30-26 untuk semua tingkat, plus 0-1 materi praktik
// per tingkat (VII Wudhu, VIII Sujud Sahwi & Tilawah, IX Shalat Idul Fitri, X-XII tidak ada).
// Kriteria praktik tidak ikut jumlah dan rata-rata (lihat PRACTICAL_KEYS) tapi tetap wajib
// untuk status Lengkap. Key memakai standar English naming + fallback legacy key.
interface OralGradeSpec {
  wafa: string
  arbain: string
  doa: string
  hadith: string
  tuhfah: string
  practical: Criterion | null
}

/**
 * Kriteria praktik dikecualikan dari rata-rata (mengikuti V1).
 * Didefinisikan sebelum pembangun kriteria lisan karena dipakai memisahkan
 * baris praktik dari materi saat menyusun urutan kolom.
 */
export const PRACTICAL_KEYS = new Set([
  'praktek',
  'praktek_wudhu',
  'wudhu_practice',
  'sujud_sahwi_tilawah',
  'prostration_practice',
  'eid_prayer_practice',
])

export type OralProgram = 'boarding' | 'regular'

/** Program lisan diturunkan dari nama kelas: "Reguler"/"Regular" → regular, selain itu boarding. */
export function getOralProgram(className: string | null | undefined): OralProgram {
  return className && /reguler|regular/i.test(className) ? 'regular' : 'boarding'
}

/**
 * Juz bawaan untuk rapor lisan saat santri BELUM punya capaian tersimpan.
 * Ini perilaku lama yang dipertahankan supaya rapor/arsip yang sudah ada tidak
 * berubah isinya saat dicetak ulang. Capaian per santri menimpa daftar ini.
 */
export const DEFAULT_ORAL_JUZ = [30, 29, 28, 27, 26]

/** @deprecated Pakai `DEFAULT_ORAL_JUZ`. Nama lama dipertahankan agar import tidak putus. */
export const ORAL_TAHFIDZ_JUZ = DEFAULT_ORAL_JUZ

/**
 * Kriteria materi + praktik lisan, TANPA baris juz. Dipisah supaya baris juz
 * bisa mengikuti capaian tiap santri, bukan daftar tetap per kelas.
 */
function buildOralBaseCriteria(spec: OralGradeSpec, program: OralProgram): Criterion[] {
  return [
    { key: 'wafa', label: 'Wafa', shortLabel: 'Wafa', desc: spec.wafa },
    { key: 'daily_prayers', label: "Do'a Harian", shortLabel: "Do'a", desc: spec.doa },
    { key: 'hadith_arbain', label: 'Hadist Arbain', shortLabel: 'Arbain', desc: spec.arbain },
    { key: 'daily_hadith', label: 'Hadist Harian', shortLabel: 'Hadis', desc: spec.hadith },
    {
      key: 'post_prayer_dhikr',
      label: 'Dzikir dan Doa Setelah Sholat',
      shortLabel: 'Dzikir Sholat',
      desc: 'Dzikir Setelah Sholat',
    },
    {
      key: 'morning_evening_dhikr',
      label: 'Dzikir Pagi dan Petang',
      shortLabel: 'Dzikir Pagi-Petang',
      desc: 'Dzikir Pagi dan Petang',
    },
    ...(program === 'boarding'
      ? [
          {
            key: 'tuhfatul_athfal',
            label: 'Matan Tuhfatul Athfal',
            shortLabel: 'Tuhfatul',
            desc: spec.tuhfah,
          },
        ]
      : []),
    ...(spec.practical ? [spec.practical] : []),
  ]
}

/** Baris kriteria untuk satu daftar juz, urut sesuai daftar yang diberikan. */
export function oralJuzCriteria(juz: readonly number[]): Criterion[] {
  return juz.map((n) => ({
    key: `tahfidz_juz_${n}`,
    label: `Tahfidz Al-Qur'an Juz ${n}`,
    shortLabel: `Juz ${n}`,
    desc: `Hafalan Juz ${n}`,
  }))
}

function buildOralCriteria(spec: OralGradeSpec, program: OralProgram): Criterion[] {
  const base = buildOralBaseCriteria(spec, program)
  const practical = base.filter((criterion) => PRACTICAL_KEYS.has(criterion.key))
  const materi = base.filter((criterion) => !PRACTICAL_KEYS.has(criterion.key))
  return [...materi, ...oralJuzCriteria(DEFAULT_ORAL_JUZ), ...practical]
}

const WUDHU: Criterion = {
  key: 'wudhu_practice',
  label: 'Praktek Wudhu',
  desc: 'Rukun, sunnah, doa, dan tata cara wudhu',
}
const SUJUD: Criterion = {
  key: 'prostration_practice',
  label: 'Praktek Sujud Sahwi dan Tilawah',
  desc: 'Praktek Sujud Sahwi dan Sujud Tilawah',
}
const SHOLAT_IED: Criterion = {
  key: 'eid_prayer_practice',
  label: 'Praktek Shalat Idul Fitri',
  desc: 'Tata cara Shalat Idul Fitri',
}

const ORAL_GRADE_SPECS: Record<number, OralGradeSpec> = {
  7: {
    wafa: 'Tilawah/Tajwid/Ghorib sesuai tingkatan santri',
    arbain: 'Hadits 1 s/d 7',
    doa: 'Target Doa No. 1 s/d 29',
    hadith: 'Target Hadits No. 1 s/d 17',
    tuhfah: 'Bait Mukaddimah & Hukum Nun Mati',
    practical: WUDHU,
  },
  8: {
    wafa: 'Tilawah/Tajwid/Ghorib sesuai tingkatan santri',
    arbain: 'Hadits 8 s/d 14',
    doa: 'Target Doa No. 30 s/d 61',
    hadith: 'Target Hadits No. 18 s/d 34',
    tuhfah: 'Hukum Mim Mati & Idgham',
    practical: SUJUD,
  },
  9: {
    wafa: 'Tilawah/Tajwid/Ghorib sesuai tingkatan santri',
    arbain: 'Hadits 15 s/d 21',
    doa: 'Target Doa No. 62 s/d 88',
    hadith: 'Target Hadits No. 35 s/d 50',
    tuhfah: 'Hukum Mad dan Pembagiannya',
    practical: SHOLAT_IED,
  },
  10: {
    wafa: 'Tilawah/Tajwid/Ghorib tingkat lanjut',
    arbain: 'Hadits 22 s/d 28',
    doa: 'Target Doa No. 89 s/d 103',
    hadith: 'Target Hadits No. 51 s/d 64',
    tuhfah: 'Matan Tuhfatul Athfal lanjutan',
    practical: null,
  },
  11: {
    wafa: 'Tilawah/Tajwid/Ghorib tingkat lanjut',
    arbain: 'Hadits 29 s/d 35',
    doa: 'Target Doa No. 104 s/d 121',
    hadith: 'Target Hadits No. 65 s/d 73',
    tuhfah: 'Matan Tuhfatul Athfal lanjutan',
    practical: null,
  },
  12: {
    wafa: 'Tilawah/Tajwid/Ghorib tingkat mutqin',
    arbain: 'Hadits 36 s/d 42',
    doa: 'Target Doa No. 122 s/d 142',
    hadith: 'Target Hadits No. 74 s/d 82',
    tuhfah: 'Matan Tuhfatul Athfal tuntas',
    practical: null,
  },
}

function buildCriteriaMap(program: OralProgram): Record<number, Criterion[]> {
  const map: Record<number, Criterion[]> = {}
  for (const [grade, spec] of Object.entries(ORAL_GRADE_SPECS)) {
    map[Number(grade)] = buildOralCriteria(spec, program)
  }
  return map
}

export const PONDOK_ORAL_CRITERIA_BY_GRADE = buildCriteriaMap('boarding')
export const PONDOK_ORAL_CRITERIA_REGULAR_BY_GRADE = buildCriteriaMap('regular')

function getOralCriteriaMap(program: OralProgram): Record<number, Criterion[]> {
  return program === 'regular' ? PONDOK_ORAL_CRITERIA_REGULAR_BY_GRADE : PONDOK_ORAL_CRITERIA_BY_GRADE
}

function getOralCriteria(grade: string | null, className?: string | null): Criterion[] {
  const map = getOralCriteriaMap(getOralProgram(className))
  const gNum = Number(grade)
  if (gNum in map) return map[gNum]
  return map[isSmaClass(grade) ? 10 : 7]
}

/**
 * Normalisasi capaian juz dari jsonb (bisa apa saja). Urutan dipertahankan
 * karena guru memilih rentang seperti 30-25 lalu 1-5; mengurutkan ulang
 * berisiko membalik rentang yang sengaja disusun menurun.
 */
export function normalizeOralJuz(value: unknown): number[] | null {
  if (!Array.isArray(value)) return null
  const seen = new Set<number>()
  const out: number[] = []
  for (const raw of value) {
    const n = typeof raw === 'number' ? raw : Number(raw)
    if (!Number.isInteger(n) || n < 1 || n > 30) continue
    if (seen.has(n)) continue
    seen.add(n)
    out.push(n)
  }
  return out.length > 0 ? out : null
}

/**
 * Juz yang dipakai satu santri. Kosong = santri lama tanpa capaian tersimpan,
 * memakai daftar bawaan supaya cetak ulang arsip tidak berubah.
 */
export function resolveOralJuz(extras?: { oral_juz?: unknown } | null): number[] {
  return normalizeOralJuz(extras?.oral_juz) ?? DEFAULT_ORAL_JUZ
}

/**
 * Baca rentang juz dari teks bebas lama (`extras.hafalan_note`), mis.
 * "Juz 30–25, 1–5" menjadi [30,29,28,27,26,25,1,2,3,4,5].
 *
 * Konservatif dengan sengaja:
 * - Teks harus memuat kata "juz". Isi seperti "Lancar" atau "1 Halaman" tidak
 *   boleh berubah menjadi juz 1.
 * - Setelah kata "juz" pertama, semua angka/rentang lanjutan dipisah koma,
 *   "dan", atau "s.d" ikut dibaca, karena guru lazim menulis
 *   "Juz 30–25, 1–5" tanpa mengulang kata "juz".
 * - Rentang hampir penuh (>= 30 juz) diperlakukan sebagai salah tulis dan
 *   hanya titik awalnya yang diambil, bukan 30 baris tak terduga.
 *
 * Hasil migrasi tetap harus diperiksa manusia; ini alat bantu, bukan otoritas.
 */
export function parseOralJuzText(text: string | null | undefined): number[] | null {
  if (!text) return null
  const source = text.trim()
  if (!/juz/i.test(source)) return null

  // Buang kata "juz" dan pemisah lazim supaya seluruh daftar bisa dipindai
  // dengan satu pola.
  const normalized = source
    .replace(/\bjuz\b/gi, ' ')
    .replace(/\b(?:dan|s\.?d|s\/d)\b/gi, ' ')
    .replace(/[;,/&]+/g, ' ')

  const out: number[] = []
  const push = (n: number) => {
    if (Number.isInteger(n) && n >= 1 && n <= 30 && !out.includes(n)) out.push(n)
  }
  const expand = (start: number, end: number) => {
    if (!Number.isInteger(start) || !Number.isInteger(end)) return
    if (start < 1 || start > 30 || end < 1 || end > 30) return
    const distance = Math.abs(end - start) + 1
    if (distance >= 30) {
      push(start)
      return
    }
    const step = end >= start ? 1 : -1
    for (let n = start; step > 0 ? n <= end : n >= end; n += step) push(n)
  }

  // Rentang dulu, lalu sisa angka tunggal. Penanda posisi dipakai agar urutan
  // tetap mengikuti tulisan guru.
  const consumed = new Set<number>()
  const rangePattern = /(\d{1,2})\s*(?:[–\-—]|\.\.)\s*(\d{1,2})/g
  let match: RegExpExecArray | null
  const ranges: { at: number; start: number; end: number }[] = []
  while ((match = rangePattern.exec(normalized)) !== null) {
    ranges.push({ at: match.index, start: Number(match[1]), end: Number(match[2]) })
    for (let i = match.index; i < match.index + match[0].length; i++) consumed.add(i)
  }

  type Item = { at: number; run: () => void }
  const items: Item[] = ranges.map((range) => ({
    at: range.at,
    run: () => expand(range.start, range.end),
  }))

  const singlePattern = /\d{1,2}/g
  while ((match = singlePattern.exec(normalized)) !== null) {
    if (consumed.has(match.index)) continue
    const value = Number(match[0])
    if (value < 1 || value > 30) continue
    items.push({ at: match.index, run: () => push(value) })
  }

  for (const item of items.sort((a, b) => a.at - b.at)) item.run()
  return out.length > 0 ? out : null
}

/**
 * Kriteria rapor lisan untuk satu santri: materi + praktik + juz miliknya.
 * Hanya untuk `pondok_oral`; tipe lain jatuh ke kriteria per kelas.
 */
export function getOralCriteriaFor(
  grade: string | null,
  className: string | null | undefined,
  juz: readonly number[],
): Criterion[] {
  const gNum = Number(grade)
  const spec = ORAL_GRADE_SPECS[gNum in ORAL_GRADE_SPECS ? gNum : isSmaClass(grade) ? 10 : 7]
  const base = buildOralBaseCriteria(spec, getOralProgram(className))
  const materi = base.filter((criterion) => !PRACTICAL_KEYS.has(criterion.key))
  const practical = base.filter((criterion) => PRACTICAL_KEYS.has(criterion.key))
  return [...materi, ...oralJuzCriteria(juz), ...practical]
}

/**
 * Kriteria efektif satu santri. Untuk lisan, juz mengikuti `extras.oral_juz`;
 * tanpa itu, perilaku lama (juz bawaan) tetap berlaku.
 */
export function getCriteriaForStudent(
  type: ReportCardType,
  grade: string | null,
  className: string | null | undefined,
  extras?: { oral_juz?: unknown } | null,
  subjectsList?: { id: string; name: string; sort_order: number }[],
): Criterion[] {
  if (type !== 'pondok_oral') {
    return getCriteriaEnhanced(type, grade, className, subjectsList)
  }
  return getOralCriteriaFor(grade, className, resolveOralJuz(extras))
}

// Peta alias legacy key -> English key untuk kompatibilitas data nilai lama
export const ORAL_LEGACY_KEY_MAP: Record<string, string> = {
  h_arbain: 'hadith_arbain',
  doa: 'daily_prayers',
  h_biru: 'daily_hadith',
  d_sholat: 'post_prayer_dhikr',
  pagi_petang: 'morning_evening_dhikr',
  praktek: 'wudhu_practice',
  praktek_wudhu: 'wudhu_practice',
  sujud_sahwi_tilawah: 'prostration_practice',
}

/** Membaca nilai kriteria dengan fallback ke key lama jika data DB masih format legacy */
export function getScoreWithFallback(scores: Record<string, number | null>, key: string): number | null {
  if (typeof scores[key] === 'number') return scores[key]
  // Coba cari via legacy key kebalikannya
  for (const [legacy, modern] of Object.entries(ORAL_LEGACY_KEY_MAP)) {
    if (modern === key && typeof scores[legacy] === 'number') {
      return scores[legacy]
    }
    if (legacy === key && typeof scores[modern] === 'number') {
      return scores[modern]
    }
  }
  return null
}

// Kriteria raport bulanan (skala 1–9)
export const BULANAN_CRITERIA: Criterion[] = [
  { key: 'character_score', label: 'Akhlak' },
  { key: 'worship_score', label: 'Ibadah' },
  { key: 'cleanliness_score', label: 'Kebersihan' },
  { key: 'quran_score', label: "Al-Qur'an" },
  { key: 'language_score', label: 'Bahasa' },
]

export interface CriterionLabelOverride {
  id?: string
  ar?: string
}

/**
 * Satu aspek bulanan punya dua kunci: `screenKey` di tabel input (kolom DB) dan
 * `printKey` di kertas cetak. Editor pengaturan menulis override ke keduanya
 * supaya label layar dan cetak tidak pernah berbeda.
 */
export const MONTHLY_ASPECTS: {
  screenKey: string
  printKey: string
  label: string
  ar: string
}[] = [
  { screenKey: 'character_score', printKey: 'nilai_akhlak', label: 'Akhlak', ar: 'الأخلاق' },
  { screenKey: 'worship_score', printKey: 'nilai_ibadah', label: 'Ibadah', ar: 'العبادة' },
  {
    screenKey: 'cleanliness_score',
    printKey: 'nilai_kebersihan',
    label: 'Kebersihan',
    ar: 'النظافة',
  },
  {
    screenKey: 'quran_score',
    printKey: 'nilai_quran',
    label: "Al-Qur'an",
    ar: 'تحسين القراءة وحفظ القرآن',
  },
  { screenKey: 'language_score', printKey: 'nilai_bahasa', label: 'Bahasa', ar: 'اللغة' },
]

/** Terapkan nama aspek yang diedit di pengaturan ke daftar kriteria layar. */
export function applyCriterionLabels(
  criteria: Criterion[],
  overrides?: Record<string, CriterionLabelOverride> | null,
): Criterion[] {
  if (!overrides || Object.keys(overrides).length === 0) return criteria
  return criteria.map((criterion) => {
    const override = overrides[criterion.key]
    const label = override?.id?.trim()
    if (!label) return criterion
    return { ...criterion, label, shortLabel: label }
  })
}

/**
 * Mata pelajaran Ujian Tulis mengikuti PROGRAM KELAS, bukan tingkat SMP/SMA.
 * Sumber: sheet cetak "Raport Reguler (ID)" dan "Raport Boarding" pada
 * RAPOR TULIS PAS 2026-2027.
 * - Reguler: 5 mapel inti (termasuk B. Arab).
 * - Boarding: 8 mapel; B. Arab tidak dicetak pada rapor boarding.
 */
export const PONDOK_SUBJECT_REGULER: Criterion[] = [
  { key: 'aqidah', label: 'Aqidah' },
  { key: 'akhlaq', label: 'Akhlaq' },
  { key: 'b_arab', label: 'B. Arab' },
  { key: 'fiqih', label: 'Fiqih' },
  { key: 'hadits', label: 'Hadits' },
]

export const PONDOK_SUBJECT_BOARDING: Criterion[] = [
  { key: 'aqidah', label: 'Aqidah' },
  { key: 'akhlaq', label: 'Akhlaq' },
  { key: 'fiqih', label: 'Fiqih' },
  { key: 'u_quran', label: "Ulumul Qur'an" },
  { key: 'hadits', label: 'Hadits' },
  { key: 'nahwu', label: 'Nahwu' },
  { key: 'shorof', label: 'Shorof' },
  { key: 'tarikh', label: 'Tarikh' },
]

/** Daftar mapel Ujian Tulis untuk satu kelas (lihat getOralProgram). */
export function getSubjectCriteria(className?: string | null): Criterion[] {
  return getOralProgram(className) === 'regular'
    ? PONDOK_SUBJECT_REGULER
    : PONDOK_SUBJECT_BOARDING
}

// Kriteria raport semester — SMP = tingkat 7-9, SMA = 10-12
export const SEMESTER_CRITERIA: Record<SemesterType, { smp: Criterion[]; sma: Criterion[] }> = {
  pondok_oral: {
    smp: PONDOK_ORAL_CRITERIA_BY_GRADE[7],
    sma: PONDOK_ORAL_CRITERIA_BY_GRADE[10],
  },
  pondok_subject: {
    smp: PONDOK_SUBJECT_BOARDING,
    sma: PONDOK_SUBJECT_BOARDING,
  },
  general: {
    smp: [
      { key: 'matematika', label: 'Matematika' },
      { key: 'ipa', label: 'IPA (Sains)' },
      { key: 'ips', label: 'IPS' },
      { key: 'bahasa_indonesia', label: 'B. Indonesia' },
      { key: 'bahasa_inggris', label: 'B. Inggris' },
      { key: 'pkn', label: 'PKn / Pancasila' },
      { key: 'pai', label: 'PAI' },
      { key: 'seni_budaya', label: 'Seni Budaya' },
      { key: 'pjok', label: 'PJOK' },
    ],
    sma: [
      { key: 'matematika', label: 'Matematika' },
      { key: 'ipa', label: 'IPA (Sains)' },
      { key: 'ips', label: 'IPS' },
      { key: 'bahasa_indonesia', label: 'B. Indonesia' },
      { key: 'bahasa_inggris', label: 'B. Inggris' },
      { key: 'pkn', label: 'PKn / Pancasila' },
      { key: 'pai', label: 'PAI' },
      { key: 'seni_budaya', label: 'Seni Budaya' },
      { key: 'pjok', label: 'PJOK' },
    ],
  },
}

export function getCriteria(
  type: ReportCardType,
  grade: string | null,
  className?: string | null,
): Criterion[] {
  if (type === 'monthly') return BULANAN_CRITERIA
  if (type === 'pondok_oral') return getOralCriteria(grade, className)
  if (type === 'pondok_subject') return getSubjectCriteria(className)
  const level = isSmaClass(grade) ? 'sma' : 'smp'
  return SEMESTER_CRITERIA[type as SemesterType][level]
}

/**
 * Versi getCriteria untuk rapor 'general' yang membaca dari tabel subjects.
 * Jika subjectsList diberikan (dari hook useSubjects), pakai itu;
 * jika kosong/undefined, fallback ke hardcode SEMESTER_CRITERIA.general.
 * Ini memungkinkan transisi bertahap — rapor pondok tetap hardcode,
 * rapor umum bisa dinamis begitu tabel subjects terisi.
 */
export function getGeneralCriteriaFromSubjects(
  subjectsList?: { id: string; name: string; sort_order: number }[],
): Criterion[] {
  if (!subjectsList || subjectsList.length === 0) {
    return SEMESTER_CRITERIA.general.smp // fallback ke hardcode
  }
  return subjectsList
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'id'))
    .map((s) => ({ key: s.id, label: s.name }))
}

/**
 * getCriteria versi enhanced — menerima opsional subjects list.
 * Untuk type='general': jika subjects tersedia, pakai itu;
 * untuk type lain: selalu hardcode.
 */
export function getCriteriaEnhanced(
  type: ReportCardType,
  grade: string | null,
  className?: string | null,
  subjectsList?: { id: string; name: string; sort_order: number }[],
): Criterion[] {
  if (type === 'monthly') return BULANAN_CRITERIA
  if (type === 'general' && subjectsList && subjectsList.length > 0) {
    return getGeneralCriteriaFromSubjects(subjectsList)
  }
  if (type === 'pondok_oral') return getOralCriteria(grade, className)
  if (type === 'pondok_subject') return getSubjectCriteria(className)
  const level = isSmaClass(grade) ? 'sma' : 'smp'
  return SEMESTER_CRITERIA[type as SemesterType][level]
}

export function isSmaClass(grade: string | null): boolean {
  const g = Number(grade)
  return g === 10 || g === 11 || g === 12
}

export function isTahfidzKey(key: string): boolean {
  return key.startsWith('tahfidz_juz_')
}

export function isPracticalKey(key: string): boolean {
  return PRACTICAL_KEYS.has(key)
}

/** Kelompok kolom rapor ujian lisan, urut sesuai tampilan. */
export type OralGroup = 'materi' | 'tahfidz' | 'praktik'

export const ORAL_GROUP_LABEL: Record<OralGroup, string> = {
  materi: 'Materi Hafalan',
  tahfidz: "Tahfidz Al-Qur'an",
  praktik: 'Praktik Ibadah',
}

/** Kelompok kolom ujian lisan; null untuk tipe raport lain (kolom tetap datar). */
export function oralGroupOf(type: ReportCardType, criterion: Criterion): OralGroup | null {
  if (type !== 'pondok_oral') return null
  if (isTahfidzKey(criterion.key)) return 'tahfidz'
  if (isPracticalKey(criterion.key)) return 'praktik'
  return 'materi'
}

/** Label ringkas untuk header kolom; label penuh tetap dipakai kertas raport. */
export function criterionShortLabel(criterion: Criterion): string {
  return criterion.shortLabel ?? criterion.label
}

export interface CriterionGroup {
  group: OralGroup
  start: number
  size: number
  items: Criterion[]
}

/** Kelompokkan kriteria berurutan untuk header dua baris dan section isian. */
export function groupCriteria(criteria: Criterion[], type: ReportCardType): CriterionGroup[] {
  const groups: CriterionGroup[] = []
  criteria.forEach((criterion, index) => {
    const group = oralGroupOf(type, criterion)
    if (group === null) return
    const last = groups[groups.length - 1]
    if (last && last.group === group) {
      last.size += 1
      last.items.push(criterion)
      return
    }
    groups.push({ group, start: index, size: 1, items: [criterion] })
  })
  return groups
}

/** Empat hari kehadiran bulanan; dihitung sebagai satu kelompok saat cek kelengkapan. */
const MONTHLY_ATTENDANCE_KEYS = ['sick_days', 'excused_days', 'absent_days', 'early_leave_days'] as const

/** Bagian drawer data pendukung yang punya titik status. */
export type MonthlySectionKey = 'fisik' | 'kehadiran' | 'sholat' | 'hafalan' | 'catatan'

export type MonthlySectionStatus = {
  key: MonthlySectionKey
  label: string
  filled: number
  total: number
  /** empty = belum diisi, partial = sebagian, complete = penuh */
  status: 'empty' | 'partial' | 'complete'
}

/**
 * Field "data pendukung" raport bulanan yang dicetak di kertas.
 * Dipakai indikator kelengkapan per baris agar musyrif tahu apa yang belum diisi
 * tanpa membuka drawer satu per satu. `key` menunjuk pada kelompok/field pertama.
 */
export const MONTHLY_SUPPORT_FIELDS = [
  { key: 'sick_days', label: 'Kehadiran (sakit, izin, alpa, pulang)' },
  { key: 'weight_kg', label: 'Berat & tinggi badan' },
  { key: 'ziyadah', label: 'Ziyadah hafalan' },
  { key: 'murojaah', label: "Muroja'ah hafalan" },
  { key: 'sholat', label: 'Sholat' },
  { key: 'notes', label: 'Catatan musyrif' },
] as const

export type MonthlySupportKey = (typeof MONTHLY_SUPPORT_FIELDS)[number]['key']

/**
 * Field yang ikut disalin dari bulan lalu saat "Salin bulan lalu" ditekan.
 * Hanya isian yang memang berlanjut antar bulan. Kehadiran tidak ikut karena
 * sakit/izin/alpa bulan lalu bukan data bulan ini; nilai sikap juga tidak,
 * karena itu justru yang perlu dinilai ulang tiap bulan.
 */
export const MONTHLY_COPY_SUPPORT_KEYS = [
  'ziyadah',
  'murojaah',
  'total_hafalan',
  'sholat',
] as const

function filledText(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0
}

function filledPositive(value: unknown): boolean {
  return typeof value === 'number' && !Number.isNaN(value) && value > 0
}

type SupportValues = Record<string, unknown> | null | undefined

/** Satu "bucket" kelengkapan: boleh terdiri dari beberapa kolom yang dihitung sekali. */
function attendanceFilled(values: SupportValues): boolean {
  return Boolean(values) && MONTHLY_ATTENDANCE_KEYS.some((key) => filledPositive(values![key]))
}

function physicalFilled(values: SupportValues): boolean {
  return Boolean(values) && (filledPositive(values!.weight_kg) || filledPositive(values!.height_cm))
}

/**
 * Bagian drawer mengikuti urutan tampil yang nyata (bukan tab; v2 tetap satu
 * halaman). Setiap bagian memetakan tepat satu atau lebih dari 6 bucket
 * `data n/6`, tanpa tumpang tindih, sehingga totalnya selalu sama dengan grid.
 * `total_hafalan`, `violations`, dan `achievements` sengaja tidak dihitung:
 * total_hafalan diturunkan dari ziyadah+murojaah saat dicetak (PrintCard.tsx:225),
 * dan dua lainnya tidak termasuk 6 field yang sudah ada.
 */
const MONTHLY_SECTION_CHECKS: {
  key: MonthlySectionKey
  label: string
  checks: { key: string; filled: (values: SupportValues) => boolean }[]
}[] = [
  {
    key: 'fisik',
    label: 'Fisik',
    checks: [{ key: 'physical', filled: physicalFilled }],
  },
  {
    key: 'kehadiran',
    label: 'Kehadiran',
    checks: [{ key: 'attendance', filled: attendanceFilled }],
  },
  {
    key: 'sholat',
    label: 'Sholat',
    checks: [{ key: 'sholat', filled: (v) => Boolean(v) && filledText(v!.sholat) }],
  },
  {
    key: 'hafalan',
    label: 'Perkembangan Hafalan',
    checks: [
      { key: 'ziyadah', filled: (v) => Boolean(v) && filledText(v!.ziyadah) },
      { key: 'murojaah', filled: (v) => Boolean(v) && filledText(v!.murojaah) },
    ],
  },
  {
    key: 'catatan',
    label: 'Catatan Musyrif',
    checks: [{ key: 'notes', filled: (v) => Boolean(v) && filledText(v!.notes) }],
  },
]

export function monthlySectionStatus(values: SupportValues): MonthlySectionStatus[] {
  return MONTHLY_SECTION_CHECKS.map((section) => {
    const filled = section.checks.filter((check) => check.filled(values)).length
    const total = section.checks.length
    return {
      key: section.key,
      label: section.label,
      filled,
      total,
      status: filled === 0 ? 'empty' : filled === total ? 'complete' : 'partial',
    }
  })
}

/**
 * Hitung kelompok data pendukung bulanan yang sudah terisi (maks 6).
 * Dijumlah dari status bagian, jadi titik status drawer dan `data n/6` di grid
 * selalu sepakat. Kehadiran dan fisik dihitung per kelompok, bukan per kolom.
 * Memakai "> 0", bukan "ada angka": payload simpan mengisi keempat kolom kehadiran
 * dengan 0 saat belum diisi, jadi 0 tidak bisa dijadikan bukti "sudah diisi".
 */
export function countMonthlySupport(values: SupportValues): number {
  return monthlySectionStatus(values).reduce((sum, section) => sum + section.filled, 0)
}

/** Jumlah hari dalam bulan (month 1-12), dipakai peringatan lunak kehadiran. */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

/**
 * Sumber chip "Salin" di drawer: nilai bulan lalu (bukan santri sebelumnya).
 * Mengikuti v1 (InputTable.jsx:1576 → useCore.jsx:511) yang hanya menyalin
 * tiga field hafalan. Chip hanya ditawarkan bila bulan lalu punya nilai dan
 * nilai saat ini berbeda; `null` berarti tidak perlu chip.
 */
export function monthlyCopySuggestion(
  prev: Record<string, unknown> | null | undefined,
  current: Record<string, unknown> | null | undefined,
): Partial<Record<'ziyadah' | 'murojaah' | 'total_hafalan', string>> {
  const out: Partial<Record<'ziyadah' | 'murojaah' | 'total_hafalan', string>> = {}
  if (!prev) return out
  for (const key of ['ziyadah', 'murojaah', 'total_hafalan'] as const) {
    const value = prev[key]
    if (!filledText(value)) continue
    const now = current?.[key]
    if (filledText(now) && String(now).trim() === String(value).trim()) continue
    out[key] = String(value).trim()
  }
  return out
}

/** True bila ada minimal satu saran salin. */
export function hasCopySuggestion(
  suggestion: Partial<Record<'ziyadah' | 'murojaah' | 'total_hafalan', string>>,
): boolean {
  return Object.keys(suggestion).length > 0
}

export const MONTHLY_SUPPORT_TOTAL = MONTHLY_SUPPORT_FIELDS.length

export const HAFALAN_PRESETS = [
  '1/2 Halaman',
  '1 Halaman',
  '5 Halaman',
  '1 Juz',
  'Lancar',
  'Mutqin',
  'Juz 30',
  '30 Juz',
]

export const CATATAN_TEMPLATES = [
  'Alhamdulillah perkembangannya sangat baik bulan ini.',
  'Perkembangan cukup baik, perlu dipertahankan.',
  'Perlu perhatian lebih pada kedisiplinan.',
  'Aktif di kelas dan mandiri.',
  'Perlu peningkatan dalam menjaga kebersihan.',
  'Target hafalan belum tercapai, perlu pendampingan.',
  'Ibadah sholat sudah teratur.',
  'Sering terlambat kegiatan pagi.',
]

export function getGradePredicateMonthly(score: number | null): string {
  if (score === null || Number.isNaN(score)) return '-'
  if (score >= 9) return 'Sangat Baik'
  if (score >= 8) return 'Baik'
  if (score >= 6) return 'Cukup'
  if (score >= 4) return 'Kurang'
  return 'Kurang Baik'
}

export function getGradePredicateSemester(score: number | null): string {
  if (score === null || Number.isNaN(score)) return '-'
  if (score >= 90) return 'A - Sangat Baik'
  if (score >= 80) return 'B - Baik'
  if (score >= 70) return 'C - Cukup'
  if (score >= SEMESTER_KKM) return 'D - Kurang'
  return 'E - Kurang Baik'
}

// Predikat Ujian Lisan mengikuti "Sistem Penilaian" di Excel (batas 90/80/60/50)
export function getGradePredicateOral(score: number | null): string {
  if (score === null || Number.isNaN(score)) return '-'
  if (score >= 90) return 'Istimewa'
  if (score >= 80) return 'Sangat Baik'
  if (score >= 60) return 'Baik'
  if (score >= SEMESTER_KKM) return 'Cukup'
  return 'Tidak Lulus'
}

export function getPredicate(type: ReportCardType, score: number | null): string {
  if (type === 'monthly') return getGradePredicateMonthly(score)
  // Ujian Lisan & Ujian Tulis memakai band yang sama, mengikuti "Sistem
  // Penilaian" pada file rapor Excel (90/80/60/50).
  if (type === 'pondok_oral' || type === 'pondok_subject') return getGradePredicateOral(score)
  return getGradePredicateSemester(score)
}

// Tint latar sel nilai sesuai band predikat (pemisahan visual input ala V1).
// Pakai warna status tema (emerald/amber/red) dengan alpha rendah agar teks tetap terbaca.
export function scoreTint(type: ReportCardType, value: number | null): string | null {
  if (value === null || Number.isNaN(value)) return null
  if (type === 'monthly') {
    if (value >= 8) return 'rgba(16, 185, 129, 0.16)'
    if (value >= 6) return 'rgba(245, 158, 11, 0.18)'
    if (value >= 4) return 'rgba(245, 158, 11, 0.32)'
    return 'rgba(239, 68, 68, 0.18)'
  }
  if (value >= 80) return 'rgba(16, 185, 129, 0.16)'
  if (value >= SEMESTER_KKM) return 'rgba(245, 158, 11, 0.20)'
  return 'rgba(239, 68, 68, 0.18)'
}

export function calcAverage(
  type: ReportCardType,
  scores: Record<string, number | null>,
  grade: string | null,
  className?: string | null,
  subjectsList?: { id: string; name: string; sort_order: number }[],
  extras?: { oral_juz?: unknown } | null,
): number | null {
  const criteria = getCriteriaForStudent(type, grade, className, extras, subjectsList)
  const values = criteria
    .filter((c) => !isPracticalKey(c.key))
    .map((c) => getScoreWithFallback(scores, c.key))
    .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v))
  if (values.length === 0) return null
  const sum = values.reduce((a, b) => a + b, 0)
  return Math.round((sum / values.length) * 100) / 100
}

/**
 * Status Lengkap.
 * Non-lisan: semua kriteria wajib bernilai.
 * Lisan: materi + praktik wajib; tahfidz mengikuti capaian santri.
 * - Santri dengan `oral_juz` tersimpan: SEMUA juz yang dipilih wajib bernilai,
 *   karena guru sudah menyatakan itu yang diuji.
 * - Santri lama tanpa `oral_juz`: aturan celah dipertahankan (boleh berhenti di
 *   celah pertama, tidak boleh bolong) supaya status arsip tidak berubah mundur.
 */
export function isComplete(
  type: ReportCardType,
  scores: Record<string, number | null>,
  grade: string | null,
  className?: string | null,
  subjectsList?: { id: string; name: string; sort_order: number }[],
  extras?: { oral_juz?: unknown } | null,
): boolean {
  const criteria = getCriteriaForStudent(type, grade, className, extras, subjectsList)
  const hasScore = (key: string) => typeof getScoreWithFallback(scores, key) === 'number'
  if (type !== 'pondok_oral') return criteria.every((c) => hasScore(c.key))

  const nonJuz = criteria.filter((c) => !isTahfidzKey(c.key))
  if (!nonJuz.every((c) => hasScore(c.key))) return false

  const juzCriteria = criteria.filter((c) => isTahfidzKey(c.key))
  // Capaian eksplisit: setiap juz yang dipilih harus sudah dinilai.
  if (normalizeOralJuz(extras?.oral_juz)) {
    return juzCriteria.every((criterion) => hasScore(criterion.key))
  }

  let gap = false
  for (const criterion of juzCriteria) {
    if (hasScore(criterion.key)) {
      if (gap) return false
    } else {
      gap = true
    }
  }
  return true
}

// Akademik tahun ajaran dari bulan (≥ Juli = YYYY/YYYY+1)
export function academicYearFromMonth(month: number, year: number): string {
  return month >= 7 ? `${year}/${year + 1}` : `${year - 1}/${year}`
}

export function periodKey(
  type: ReportCardType,
  opts: { month?: number; year?: number; semester?: 1 | 2; academicYearId?: string },
): string {
  return type === 'monthly'
    ? `monthly__${opts.year}__${opts.month}`
    : `${opts.semester}__${opts.academicYearId ?? ''}`
}

export function periodLabel(
  type: ReportCardType,
  opts: { month?: number; year?: number; semester?: 1 | 2; academicYear?: string },
): string {
  if (type === 'monthly') {
    const m = opts.month ?? 1
    return `${MONTH_NAMES[m - 1]} ${opts.year ?? ''}`
  }
  return `${SEMESTER_LABEL[(opts.semester ?? 1) as 1 | 2]} — ${opts.academicYear ?? ''}`
}
