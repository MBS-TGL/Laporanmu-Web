import { describe, expect, it } from 'vitest'
import { DORM_CODEC } from './dormView'

describe('DORM_CODEC', () => {
  it('URL polos berarti tanpa filter', () => {
    expect(DORM_CODEC.parse(new URLSearchParams(''))).toEqual({
      search: '',
      gender: '',
      status: '',
      musyrif: '',
      penuh: false,
      tersedia: false,
    })
  })

  it('membaca semua filter dari query', () => {
    const view = DORM_CODEC.parse(
      new URLSearchParams('q=ahmad&gender=L&status=active&musyrif=t1&penuh=1&tersedia=1'),
    )
    expect(view).toEqual({
      search: 'ahmad',
      gender: 'L',
      status: 'active',
      musyrif: 't1',
      penuh: true,
      tersedia: true,
    })
  })

  it('menulis tampilan default sebagai ketiadaan parameter', () => {
    const params = DORM_CODEC.serialize(DORM_CODEC.defaults(), new URLSearchParams('tab=board'))
    // Parameter milik halaman lain tidak boleh hilang.
    expect(params.get('tab')).toBe('board')
    expect(params.toString()).toBe('tab=board')
  })

  it('flag nonaktif tidak menulis penuh=0', () => {
    const params = DORM_CODEC.serialize(
      { ...DORM_CODEC.defaults(), penuh: false },
      new URLSearchParams(''),
    )
    expect(params.has('penuh')).toBe(false)
  })

  it('menghapus parameter saat filter dikosongkan', () => {
    const withFilter = new URLSearchParams('q=ahmad&gender=L&penuh=1')
    const params = DORM_CODEC.serialize(DORM_CODEC.defaults(), withFilter)
    expect(params.has('q')).toBe(false)
    expect(params.has('gender')).toBe(false)
    expect(params.has('penuh')).toBe(false)
  })

  it('round-trip: serialize lalu parse menghasilkan tampilan yang sama', () => {
    const view = {
      search: 'siti',
      gender: 'female' as const,
      status: 'full' as const,
      musyrif: 't9',
      penuh: true,
      tersedia: false,
    }
    expect(DORM_CODEC.parse(DORM_CODEC.serialize(view, new URLSearchParams('')))).toEqual(view)
  })
})
