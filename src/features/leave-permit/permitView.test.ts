import { describe, expect, it } from 'vitest'
import { PERMIT_CODEC } from './permitView'

describe('PERMIT_CODEC', () => {
  it('URL polos berarti tanpa filter', () => {
    expect(PERMIT_CODEC.parse(new URLSearchParams(''))).toEqual({
      search: '',
      status: '',
      classId: '',
      from: '',
      to: '',
    })
  })

  it('membaca kelima filter', () => {
    expect(
      PERMIT_CODEC.parse(
        new URLSearchParams('q=ahmad&status=departed&kelas=c1&dari=2026-01-01&sampai=2026-01-05'),
      ),
    ).toEqual({
      search: 'ahmad',
      status: 'departed',
      classId: 'c1',
      from: '2026-01-01',
      to: '2026-01-05',
    })
  })

  it('menulis status TIDAK menghapus parameter lain', () => {
    // Regresi: kode lama memakai setSearchParams({ status }) yang membuang
    // seluruh parameter lain, termasuk tab dan parameter dari halaman lain.
    const params = PERMIT_CODEC.serialize(
      { search: '', status: 'issued', classId: '', from: '', to: '' },
      new URLSearchParams('tab=aktif&sumber=gate&x=1'),
    )
    expect(params.get('status')).toBe('issued')
    expect(params.get('tab')).toBe('aktif')
    expect(params.get('sumber')).toBe('gate')
    expect(params.get('x')).toBe('1')
  })

  it('menghapus status hanya menghapus kunci status', () => {
    const params = PERMIT_CODEC.serialize(
      { search: '', status: '', classId: '', from: '', to: '' },
      new URLSearchParams('status=issued&tab=aktif'),
    )
    expect(params.has('status')).toBe(false)
    expect(params.get('tab')).toBe('aktif')
  })

  it('round-trip menghasilkan tampilan yang sama', () => {
    const view = {
      search: 'sakit',
      status: 'overdue' as const,
      classId: 'c9',
      from: '2026-03-01',
      to: '2026-03-31',
    }
    expect(PERMIT_CODEC.parse(PERMIT_CODEC.serialize(view, new URLSearchParams('')))).toEqual(view)
  })
})
