export type BenefitKind = 'nominal' | 'percent' | 'full'
export type DiscountTarget = 'all' | 'spp'

export const BENEFIT_OPTIONS: { value: BenefitKind; label: string }[] = [
  { value: 'nominal', label: 'Nominal' },
  { value: 'percent', label: 'Persentase' },
  { value: 'full', label: 'Gratis semua' },
]

export const TARGET_OPTIONS: { value: DiscountTarget; label: string }[] = [
  { value: 'all', label: 'Semua biaya' },
  { value: 'spp', label: 'SPP' },
]

const rupiah = (value: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(value)

const percent = (value: number) =>
  new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(value)

export interface BenefitFields {
  benefit_kind: BenefitKind
  discount_target: DiscountTarget
  amount: number
}

/** Teks ringkas bentuk bantuan untuk tabel dan kartu ponsel. */
export function benefitText(row: BenefitFields): string {
  if (row.benefit_kind === 'full') return 'Gratis semua'
  const target = row.discount_target === 'spp' ? 'SPP' : 'semua biaya'
  if (row.benefit_kind === 'percent') {
    return `${percent(row.amount)}% dari ${target}`
  }
  return `${rupiah(row.amount)} untuk ${target}`
}
