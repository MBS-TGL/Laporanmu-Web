import { describe, expect, it } from 'vitest'
import { COUNSELING_CODEC } from './counselingView'

describe('COUNSELING_CODEC', () => {
  it('URL polos berarti tanpa filter', () => {
    expect(COUNSELING_CODEC.parse(new URLSearchParams(''))).toEqual({
      search: '',
      category: '',
      urgency: '',
      status: '',
      from: '',
      to: '',
    })
  })

  it('membaca semua filter termasuk rentang tanggal', () => {
    expect(
      COUNSELING_CODEC.parse(
        new URLSearchParams('q=bola&kategori=academic&urgensi=high&status=in_progress&dari=2026-01-01&sampai=2026-01-31'),
      ),
    ).toEqual({
      search: 'bola',
      category: 'academic',
      urgency: 'high',
      status: 'in_progress',
      from: '2026-01-01',
      to: '2026-01-31',
    })
  })

  it('deep-link formulir tidak tersentuh saat filter ditulis', () => {
    // Halaman lain membuka BK dengan `new=1&studentId=...`; menulis filter
    // tidak boleh menghapus parameter itu.
    const params = COUNSELING_CODEC.serialize(
      { search: 'x', category: '', urgency: '', status: '', from: '', to: '' },
      new URLSearchParams('new=1&studentId=s1&studentName=Ahmad'),
    )
    expect(params.get('new')).toBe('1')
    expect(params.get('studentId')).toBe('s1')
    expect(params.get('q')).toBe('x')
  })

  it('filter kosong tidak menulis parameter', () => {
    const params = COUNSELING_CODEC.serialize(
      COUNSELING_CODEC.defaults(),
      new URLSearchParams('tab=surat-resmi'),
    )
    expect(params.toString()).toBe('tab=surat-resmi')
  })

  it('round-trip menghasilkan tampilan yang sama', () => {
    const view = {
      search: 'malas',
      category: 'academic' as const,
      urgency: 'high' as const,
      status: 'in_progress' as const,
      from: '2026-02-01',
      to: '2026-02-28',
    }
    expect(COUNSELING_CODEC.parse(COUNSELING_CODEC.serialize(view, new URLSearchParams('')))).toEqual(view)
  })
})
