import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { HalaqahBlock } from './HalaqahBlock'
import type { PrintHalaqahPayload } from './halaqah'

const payload = (overrides: Partial<PrintHalaqahPayload> = {}): PrintHalaqahPayload => ({
  rows: [
    {
      no: 1,
      surah: 'Al-Mulk',
      surahArabic: 'الملك',
      ayat: '1–30',
      makharijul: 'A',
      tajwid: 'A',
      hafalan: '100%',
      hafalanArabic: 'ممتاز',
      repeated: false,
    },
  ],
  tafhizhComment: null,
  tajwidComment: null,
  adabComment: null,
  tajwidMaterial: null,
  tajwidScore: null,
  averagePercent: 100,
  averageLabel: 'Mumtaz',
  averageLabelArabic: 'ممتاز',
  teacherName: null,
  ...overrides,
})

describe('HalaqahBlock — tata letak cetak', () => {
  it('tidak mengunci seluruh blok agar tidak terbelah', () => {
    const { container } = render(<HalaqahBlock halaqah={payload()} lang="id" isA4 />)
    const root = container.firstElementChild as HTMLElement
    // Regresi: `pageBreakInside: avoid` pada seluruh blok membuat tabel yang
    // tidak muat dilempar utuh ke halaman 2 dan menyisakan ruang kosong besar.
    expect(root.style.pageBreakInside).toBe('')
  })

  it('tidak merender apa pun tanpa data, supaya rapor tanpa halaqah tidak berubah', () => {
    const { container } = render(<HalaqahBlock halaqah={null} lang="id" isA4 />)
    expect(container.firstElementChild).toBeNull()
  })

  it('tidak merender apa pun bila daftar surat kosong', () => {
    const { container } = render(<HalaqahBlock halaqah={payload({ rows: [] })} lang="id" isA4 />)
    expect(container.firstElementChild).toBeNull()
  })

  it('menandai surat yang diulang', () => {
    const rows = payload().rows.map((row) => ({ ...row, repeated: true }))
    const { getByText } = render(<HalaqahBlock halaqah={payload({ rows })} lang="id" isA4 />)
    expect(getByText(/\(ulang\)/)).toBeTruthy()
  })
})
