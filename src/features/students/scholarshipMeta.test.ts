import { describe, expect, it } from 'vitest'
import { benefitText } from './scholarshipMeta'

describe('benefitText', () => {
  it('gratis semua tidak menampilkan angka', () => {
    expect(benefitText({ benefit_kind: 'full', discount_target: 'spp', amount: 0 })).toBe(
      'Gratis semua',
    )
  })

  it('persentase menyebut targetnya', () => {
    expect(benefitText({ benefit_kind: 'percent', discount_target: 'spp', amount: 50 })).toBe(
      '50% dari SPP',
    )
    expect(benefitText({ benefit_kind: 'percent', discount_target: 'all', amount: 12.5 })).toBe(
      '12,5% dari semua biaya',
    )
  })

  it('nominal memakai format rupiah', () => {
    const text = benefitText({ benefit_kind: 'nominal', discount_target: 'spp', amount: 300000 })
    expect(text).toContain('300.000')
    expect(text).toContain('SPP')
  })
})
