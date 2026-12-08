import { describe, expect, it } from 'vitest'
import { ACTIVITIES_CODEC, ACTIVITIES_VIEW_PARAMS } from './activitiesView'

function parse(query: string) {
  return ACTIVITIES_CODEC.parse(new URLSearchParams(query))
}

describe('ACTIVITIES_CODEC', () => {
  it('default: tanpa filter, halaman 1', () => {
    expect(parse('')).toEqual({ search: '', coach: '', coachId: '', sort: '', page: 1 })
  })

  it('membaca filter lengkap termasuk urutan', () => {
    expect(parse('q=pramuka&pembina=coached&pembina_id=t-1&urut=members_desc&eHal=2')).toEqual({
      search: 'pramuka',
      coach: 'coached',
      coachId: 't-1',
      sort: 'members_desc',
      page: 2,
    })
  })

  it('nilai tak dikenal dibuang, bukan diteruskan', () => {
    expect(parse('pembina=entah&urut=umur')).toEqual({
      search: '',
      coach: '',
      coachId: '',
      sort: '',
      page: 1,
    })
  })

  it('setiap kunci yang ditulis terdaftar sebagai owned param', () => {
    const next = ACTIVITIES_CODEC.serialize(
      { search: 'a', coach: 'uncoached', coachId: 't-1', sort: 'name_desc', page: 2 },
      new URLSearchParams(),
    )
    for (const key of next.keys()) {
      expect(ACTIVITIES_VIEW_PARAMS).toContain(key)
    }
  })

  it('mempertahankan tab Ekstrakurikuler yang aktif', () => {
    const next = ACTIVITIES_CODEC.serialize(
      { search: '', coach: 'coached', coachId: '', sort: '', page: 1 },
      new URLSearchParams('tab=kegiatan'),
    )
    expect(next.get('tab')).toBe('kegiatan')
  })
})
