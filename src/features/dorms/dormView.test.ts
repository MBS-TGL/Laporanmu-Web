import { describe, expect, it } from 'vitest'
import { DORM_CODEC } from './dormView'

describe('DORM_CODEC', () => {
  it('URL polos berarti tanpa filter dan tab Kamar', () => {
    expect(DORM_CODEC.parse(new URLSearchParams(''))).toEqual({
      search: '',
      gender: '',
      status: '',
      musyrif: '',
      penuh: false,
      tersedia: false,
      tab: 'rooms',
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
      tab: 'rooms',
    })
  })

  // Regresi: tab dulu `defaultActiveKey` sehingga tidak bisa dibagikan dan
  // selalu kembali ke Kamar setelah refresh.
  it('membaca tab penempatan dari query', () => {
    expect(DORM_CODEC.parse(new URLSearchParams('tab=penempatan')).tab).toBe('penempatan')
    expect(DORM_CODEC.parse(new URLSearchParams('tab=inspeksi')).tab).toBe('inspeksi')
    expect(DORM_CODEC.parse(new URLSearchParams('tab=piket')).tab).toBe('piket')
    expect(DORM_CODEC.parse(new URLSearchParams('tab=riwayat')).tab).toBe('riwayat')
    expect(DORM_CODEC.parse(new URLSearchParams('tab=sampah')).tab).toBe('rooms')
  })

  it('menulis tampilan default sebagai ketiadaan parameter', () => {
    const params = DORM_CODEC.serialize(DORM_CODEC.defaults(), new URLSearchParams('month=5'))
    // Parameter milik halaman lain tidak boleh hilang.
    expect(params.get('month')).toBe('5')
    expect(params.toString()).toBe('month=5')
  })

  it('tab penempatan ditulis ke URL, tab Kamar tidak', () => {
    const toPlacement = DORM_CODEC.serialize(
      { ...DORM_CODEC.defaults(), tab: 'penempatan' },
      new URLSearchParams(''),
    )
    expect(toPlacement.get('tab')).toBe('penempatan')
    const toRooms = DORM_CODEC.serialize(
      { ...DORM_CODEC.defaults(), tab: 'rooms' },
      new URLSearchParams('tab=penempatan'),
    )
    expect(toRooms.has('tab')).toBe(false)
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
      tab: 'penempatan' as const,
    }
    expect(DORM_CODEC.parse(DORM_CODEC.serialize(view, new URLSearchParams('')))).toEqual(view)
  })
})
