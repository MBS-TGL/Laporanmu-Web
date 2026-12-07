import { describe, expect, it } from 'vitest'
import { HEALTH_CODEC } from './healthView'

describe('HEALTH_CODEC', () => {
  it('URL polos: tab Rekam, periode semua, status semua', () => {
    expect(HEALTH_CODEC.parse(new URLSearchParams(''))).toEqual({
      search: '',
      period: 'all',
      status: 'all',
      className: '',
      tab: 'rekam',
    })
  })

  it('membaca tab dan filter sekaligus', () => {
    expect(
      HEALTH_CODEC.parse(new URLSearchParams('q=demam&periode=7d&status=UKS&kelas=7A&tab=stok')),
    ).toEqual({
      search: 'demam',
      period: '7d',
      status: 'UKS',
      className: '7A',
      tab: 'stok',
    })
  })

  it('nilai tidak dikenal jatuh ke default, bukan diteruskan', () => {
    const view = HEALTH_CODEC.parse(new URLSearchParams('periode=99d&status=Hilang&tab=lain'))
    expect(view.period).toBe('all')
    expect(view.status).toBe('all')
    expect(view.tab).toBe('rekam')
  })

  it('tab Rekam dan periode semua tidak ditulis ke URL', () => {
    const params = HEALTH_CODEC.serialize(HEALTH_CODEC.defaults(), new URLSearchParams(''))
    expect(params.toString()).toBe('')
  })

  it('tab dan filter ditulis bersama tanpa saling menimpa', () => {
    const params = HEALTH_CODEC.serialize(
      { search: 'batuk', period: 'today', status: 'Dormitory', className: '', tab: 'stok' },
      new URLSearchParams(''),
    )
    expect(params.get('q')).toBe('batuk')
    expect(params.get('periode')).toBe('today')
    expect(params.get('status')).toBe('Dormitory')
    expect(params.get('tab')).toBe('stok')
  })
})
