import type { BenefitKind, DiscountTarget } from '../students/scholarshipMeta'

/**
 * Mesin potongan beasiswa untuk tagihan. Murni (tanpa Supabase) supaya aturan
 * uang bisa diuji tanpa database dan hanya punya satu sumber kebenaran.
 */

export interface DiscountScholarship {
  id: string
  student_id: string
  name: string
  benefit_kind: BenefitKind
  discount_target: DiscountTarget
  amount: number
  period_start: string
  period_end: string | null
  status: 'active' | 'ended'
}

export interface DiscountObligation {
  id: string
  student_id: string
  amount: number
  gross_amount?: number | null
  discount_amount?: number | null
  period: string | null
  due_date?: string | null
  paid?: number
  component?: { category?: string | null } | null
}

export interface DiscountResult {
  gross: number
  discount: number
  amount: number
  /** Nama beasiswa yang ikut memotong, untuk tooltip/penjelasan. */
  scholarships: string[]
}

const MONTH = /^\d{4}-\d{2}$/

function monthOf(date: string): string {
  return date.slice(0, 7)
}

/** Apakah beasiswa berlaku untuk satu kewajiban pada tanggal acuan `today`. */
export function coversObligation(
  scholarship: DiscountScholarship,
  obligation: DiscountObligation,
  today: string,
): boolean {
  if (scholarship.status !== 'active') return false
  if (
    scholarship.discount_target === 'spp' &&
    obligation.component?.category !== 'spp'
  ) {
    return false
  }

  const period = obligation.period ?? ''
  if (MONTH.test(period)) {
    // Bulanan: bulan tagihan harus berada di dalam masa beasiswa (inklusif).
    const start = monthOf(scholarship.period_start)
    const end = scholarship.period_end ? monthOf(scholarship.period_end) : null
    return period >= start && (end === null || period <= end)
  }

  // Sekali/semester tidak punya periode bulan. Pakai jatuh tempo, atau hari
  // ini bila tidak ada tenggat.
  const anchor = obligation.due_date || today
  return (
    scholarship.period_start <= anchor &&
    (scholarship.period_end === null || anchor <= scholarship.period_end)
  )
}

function discountOf(scholarship: DiscountScholarship, gross: number): number {
  if (scholarship.benefit_kind === 'full') return gross
  if (scholarship.benefit_kind === 'percent') {
    return Math.floor((gross * scholarship.amount) / 100)
  }
  return Math.round(scholarship.amount)
}

/**
 * Potongan untuk satu kewajiban.
 *
 * Semua beasiswa dihitung terhadap nilai dasar lalu dijumlahkan (keputusan
 * produk), total dibatasi nilai tagihan dan tidak boleh menurunkan tagihan di
 * bawah jumlah yang sudah dibayar.
 */
export function computeObligationDiscount(
  obligation: DiscountObligation,
  scholarships: DiscountScholarship[],
  today: string,
): DiscountResult {
  const gross = Math.max(0, Math.round(obligation.gross_amount ?? obligation.amount))
  const paid = Math.max(0, Math.round(obligation.paid ?? 0))

  let total = 0
  const names: string[] = []
  for (const scholarship of scholarships) {
    if (scholarship.student_id !== obligation.student_id) continue
    if (!coversObligation(scholarship, obligation, today)) continue
    const value = discountOf(scholarship, gross)
    if (value <= 0) continue
    total += value
    names.push(scholarship.name)
  }

  const discount = Math.min(total, gross, Math.max(gross - paid, 0))
  return {
    gross,
    discount,
    amount: gross - discount,
    scholarships: names,
  }
}

/** Potongan untuk banyak kewajiban sekaligus, berkunci id kewajiban. */
export function computeDiscounts(
  obligations: DiscountObligation[],
  scholarships: DiscountScholarship[],
  today: string,
): Map<string, DiscountResult> {
  const out = new Map<string, DiscountResult>()
  for (const obligation of obligations) {
    out.set(obligation.id, computeObligationDiscount(obligation, scholarships, today))
  }
  return out
}
