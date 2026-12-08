import { describe, expect, it } from 'vitest'
import { REPORTS_CODEC, REPORTS_VIEW_PARAMS } from './reportsView'
import { RULES_VIEW_PARAMS } from './rulesView'

function parse(query: string) {
  return REPORTS_CODEC.parse(new URLSearchParams(query))
}

describe('REPORTS_CODEC', () => {
  it('default: tanpa filter, halaman 1', () => {
    expect(parse('')).toEqual({
      search: '',
      ruleId: '',
      kind: '',
      from: '',
      to: '',
      page: 1,
    })
  })

  it('membaca filter lengkap termasuk rentang tanggal', () => {
    expect(parse('q=ahmad&catatan_rule=r-1&catatan_tipe=negative&dari=2026-12-01&sampai=2026-12-07&cHal=2')).toEqual({
      search: 'ahmad',
      ruleId: 'r-1',
      kind: 'negative',
      from: '2026-12-01',
      to: '2026-12-07',
      page: 2,
    })
  })

  it('tipe tak dikenal dibuang', () => {
    expect(parse('catatan_tipe=netral').kind).toBe('')
  })

  it('setiap kunci yang ditulis terdaftar sebagai owned param', () => {
    const next = REPORTS_CODEC.serialize(
      { search: 'a', ruleId: 'b', kind: 'positive', from: '2026-01-01', to: '2026-01-31', page: 2 },
      new URLSearchParams(),
    )
    for (const key of next.keys()) {
      expect(REPORTS_VIEW_PARAMS).toContain(key)
    }
  })

  it('hanya `q` yang dibagi dengan Aturan Poin, sisanya berprefiks', () => {
    // Aturan Poin dan Catatan Poin berbagi route /discipline. Kunci selain `q`
    // harus unik agar filter salah satu tab tidak menimpa tab lain.
    const shared = REPORTS_VIEW_PARAMS.filter(
      (key) => key !== 'q' && (RULES_VIEW_PARAMS as readonly string[]).includes(key),
    )
    expect(shared).toEqual([])
  })
})
