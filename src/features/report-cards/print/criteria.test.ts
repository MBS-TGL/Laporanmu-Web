import { describe, expect, it } from 'vitest'
import { getPrintCriteria, getPrintCriteriaForJuz } from './criteria'

describe('getPrintCriteria lisan', () => {
  it('boarding mencetak 12 baris non-praktik + 1 praktik di tingkat 7', () => {
    const criteria = getPrintCriteria('pondok_oral', '7', '7A Boarding')
    expect(criteria.filter((c) => !c.practical)).toHaveLength(12)
    expect(criteria.filter((c) => c.practical)).toHaveLength(1)
    expect(criteria.find((c) => c.key === 'tuhfatul_athfal')?.ar).toBe('تحفة الأطفال')
  })

  it('reguler mencetak 11 baris non-praktik tanpa Tuhfatul', () => {
    const criteria = getPrintCriteria('pondok_oral', '7', '7A Reguler')
    expect(criteria.filter((c) => !c.practical)).toHaveLength(11)
    expect(criteria.map((c) => c.key)).not.toContain('tuhfatul_athfal')
  })

  it('menghasilkan label Arab untuk tiap baris', () => {
    const criteria = getPrintCriteria('pondok_oral', '10', '10A')
    expect(criteria.every((c) => Boolean(c.ar))).toBe(true)
  })

  it('rapor bulanan tetap memakai 5 kolom tetap', () => {
    expect(getPrintCriteria('monthly', null)).toHaveLength(5)
  })
})

describe('getPrintCriteriaForJuz', () => {
  it('satu juz menghasilkan satu baris juz, bukan lima', () => {
    const criteria = getPrintCriteriaForJuz('pondok_oral', '7', '7A Boarding', [30])
    const juzRows = criteria.filter((c) => c.key.startsWith('tahfidz_juz_'))
    expect(juzRows.map((c) => c.key)).toEqual(['tahfidz_juz_30'])
  })

  it('dua rentang dicetak sesuai urutan pilihan guru', () => {
    const criteria = getPrintCriteriaForJuz('pondok_oral', '7', '7A Boarding', [30, 29, 1, 2])
    expect(
      criteria.filter((c) => c.key.startsWith('tahfidz_juz_')).map((c) => c.key),
    ).toEqual(['tahfidz_juz_30', 'tahfidz_juz_29', 'tahfidz_juz_1', 'tahfidz_juz_2'])
  })

  it('materi dan praktik tetap tercetak', () => {
    const criteria = getPrintCriteriaForJuz('pondok_oral', '7', '7A Boarding', [30])
    expect(criteria.some((c) => c.key === 'wafa')).toBe(true)
    expect(criteria.some((c) => c.key === 'tuhfatul_athfal')).toBe(true)
    expect(criteria.some((c) => c.practical)).toBe(true)
  })

  it('label Arab juz mengikuti nomornya', () => {
    const criteria = getPrintCriteriaForJuz('pondok_oral', '7', '7A Boarding', [5])
    expect(criteria.find((c) => c.key === 'tahfidz_juz_5')?.ar).toContain('٥')
  })

  it('tipe non-lisan tidak terpengaruh juz', () => {
    expect(getPrintCriteriaForJuz('monthly', null, null, [30])).toEqual(
      getPrintCriteria('monthly', null),
    )
  })
})
