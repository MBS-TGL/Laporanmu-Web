import type { HalaqahAssessment } from '../../halaqah/types'
import {
  ASSESSMENT_GRADE_META,
  type AssessmentGrade,
  effectivePredicate,
  hafalanPercent,
  HAFALAN_PREDICATE_META,
  tajwidPercent,
} from '../../halaqah/assessmentPredicate'
import { surahByNumber } from '../../../shared/constants/quran'

/**
 * Bentuk data penilaian halaqah yang siap dicetak.
 *
 * Konversi sengaja terjadi di sini, bukan di `PrintCard`: komponen cetak hanya
 * menerima angka dan label jadi, sehingga ambang predikat tetap satu sumber
 * (`halaqah/assessmentPredicate.ts`) dan tidak disalin ulang ke `print/`.
 */
export interface PrintHalaqahRow {
  no: number
  surah: string
  surahArabic: string
  ayat: string
  makharijul: string
  tajwid: string
  hafalan: string
  hafalanArabic: string
  repeated: boolean
}

export interface PrintHalaqahPayload {
  rows: PrintHalaqahRow[]
  tafhizhComment: string | null
  tajwidComment: string | null
  adabComment: string | null
  tajwidMaterial: string | null
  tajwidScore: number | null
  averagePercent: number | null
  /** Persentase rata-rata dalam bentuk label predikat ("Mumtaz", dst). */
  averageLabel: string | null
  averageLabelArabic: string | null
  teacherName: string | null
}

const gradeLabel = (grade: AssessmentGrade | null): string =>
  grade ? ASSESSMENT_GRADE_META[grade].label : '-'

/**
 * Level dari `grade` kelas. Rentangnya sama dengan `isSmaClass` (10-12 = SMA),
 * tetapi di sini rentang SMP juga eksplisit supaya grade di luar 7-12 tidak
 * diam-diam dianggap SMP — itu akan menurunkan nilai santri tanpa alasan.
 *
 * `null` bila grade kosong/di luar rentang: aturan "Mengulang" tidak diterapkan.
 */
function levelOf(grade: string | null | undefined): 'smp' | 'sma' | null {
  if (!grade || !String(grade).trim()) return null
  const n = Number(grade)
  if (n >= 7 && n <= 9) return 'smp'
  if (n >= 10 && n <= 12) return 'sma'
  return null
}

/**
 * `null` berarti tidak ada penilaian: blok tidak boleh dicetak sebagai tabel kosong.
 * `grade` dipakai untuk aturan "Mengulang" (batas predikat SMP vs SMA).
 */
export function toPrintHalaqah(
  assessment: HalaqahAssessment | null,
  grade?: string | null,
): PrintHalaqahPayload | null {
  if (!assessment) return null
  const items = [...(assessment.items ?? [])].sort((a, b) => a.sort_order - b.sort_order)
  if (items.length === 0) return null
  const level = levelOf(grade)

  const rows: PrintHalaqahRow[] = items.map((item, index) => {
    const surah = surahByNumber(item.surah_number)
    const percent = hafalanPercent(item.ayat_total, item.ayat_wrong)
    // Predikat yang dicetak WAJIB memperhitungkan "Mengulang", bukan persentase
    // mentah: santri yang mengulang dibatasi Maqbul (SMP) / Jayyid (SMA).
    const predicate = effectivePredicate(percent, { repeated: item.is_repeated, level })
    return {
      no: index + 1,
      surah: surah?.nameLatin ?? `Surah ${item.surah_number}`,
      surahArabic: surah?.nameArabic ?? '',
      ayat:
        item.ayat_from && item.ayat_to && item.ayat_from !== item.ayat_to
          ? `${item.ayat_from}–${item.ayat_to}`
          : String(item.ayat_total),
      makharijul: gradeLabel(item.makharijul),
      tajwid: gradeLabel(item.tajwid_grade),
      hafalan: `${percent}%`,
      hafalanArabic: predicate ? HAFALAN_PREDICATE_META[predicate].arab : '-',
      repeated: item.is_repeated,
    }
  })

  const averagePercent =
    Math.round((items.reduce((acc, item) => acc + hafalanPercent(item.ayat_total, item.ayat_wrong), 0) / items.length) * 10) /
    10
  const averagePredicate = effectivePredicate(averagePercent, { level, repeated: false })

  return {
    rows,
    tafhizhComment: assessment.tafhizh_comment,
    tajwidComment: assessment.tajwid_comment,
    adabComment: assessment.adab_comment,
    tajwidMaterial: assessment.tajwid_material,
    tajwidScore: tajwidPercent(assessment.tajwid_total, assessment.tajwid_correct),
    averagePercent,
    averageLabel: averagePredicate ? HAFALAN_PREDICATE_META[averagePredicate].label : null,
    averageLabelArabic: averagePredicate ? HAFALAN_PREDICATE_META[averagePredicate].arab : null,
    teacherName: assessment.teacher?.name ?? null,
  }
}
