import { describe, expect, it } from 'vitest'
import { SAVINGS_CODEC } from './savingsView'

describe('SAVINGS_CODEC', () => {
  it('URL polos berarti semua rekening', () => {
    expect(SAVINGS_CODEC.parse(new URLSearchParams(''))).toEqual({ search: '', status: '' })
  })

  it('membaca pencarian dan status', () => {
    expect(SAVINGS_CODEC.parse(new URLSearchParams('q=ahmad&status=closed'))).toEqual({
      search: 'ahmad',
      status: 'closed',
    })
  })

  it('status tidak dikenal dibaca sebagai semua, bukan diteruskan', () => {
    expect(SAVINGS_CODEC.parse(new URLSearchParams('status=hapus')).status).toBe('')
  })

  it('default tidak menulis parameter', () => {
    const params = SAVINGS_CODEC.serialize(SAVINGS_CODEC.defaults(), new URLSearchParams(''))
    expect(params.toString()).toBe('')
  })

  it('parameter lain di URL tidak hilang', () => {
    const params = SAVINGS_CODEC.serialize(
      { search: 'x', status: 'active' },
      new URLSearchParams('tab=ledger'),
    )
    expect(params.get('tab')).toBe('ledger')
    expect(params.get('q')).toBe('x')
    expect(params.get('status')).toBe('active')
  })
})
