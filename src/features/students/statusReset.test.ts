import { describe, expect, it } from 'vitest'
import { defaultView, parseListView, serializeListView, type ListView } from './listView'

/**
 * Regresi (laporan pengguna): pilih status "Pindah", lalu kembali ke "Aktif"
 * tidak bisa. Penyebabnya bukan UI, melainkan interaksi dua hal:
 *
 * 1. `active` adalah status default, jadi serialize MENGHAPUS `?status`.
 *    URL kembali polos.
 * 2. Filter terakhir disimpan di localStorage dan dipulihkan saat URL polos.
 *    Effect simpan sengaja melewati URL polos, sehingga entri lama
 *    (`status=transferred`) tidak pernah diperbarui dan dipulihkan kembali.
 *
 * Perbaikannya: setiap perubahan tampilan menulis bentuk kanonik tampilan BARU,
 * dan tampilan default menghapus entri (bukan menyimpan string kosong).
 *
 * Test ini mengunci aturan codec yang membuat perbaikan itu bekerja: tampilan
 * default harus menghasilkan query kosong, dan tampilan non-default harus
 * menghasilkan query yang bisa dibaca kembali tanpa kehilangan status.
 */
describe('status santri kembali ke default', () => {
  const statusOf = (view: Partial<ListView>) => parseListView(serializeListView({ ...defaultView(), ...view })).status

  it('status non-default menulis ?status ke URL', () => {
    expect(serializeListView({ ...defaultView(), status: 'transferred' }).get('status')).toBe('transferred')
    expect(serializeListView({ ...defaultView(), status: 'left' }).get('status')).toBe('left')
  })

  it('status default menghasilkan query kosong, bukan status=active', () => {
    const params = serializeListView({ ...defaultView(), status: 'active' })
    expect(params.get('status')).toBeNull()
    expect(params.toString()).toBe('')
  })

  it('kembali dari Pindah ke Aktif menghasilkan URL polos', () => {
    // Tindakan pengguna: Pindah lalu Aktif.
    const afterTransferred = serializeListView({ ...defaultView(), status: 'transferred' })
    const afterActive = serializeListView({ ...parseListView(afterTransferred), status: 'active' }, afterTransferred)
    expect(afterActive.toString()).toBe('')
    // URL polos dibaca sebagai status default, bukan status sebelumnya.
    expect(parseListView(afterActive).status).toBe('active')
  })

  it('urutan tiga status tidak saling menempel', () => {
    let params = serializeListView({ ...defaultView(), status: 'transferred' })
    params = serializeListView({ ...parseListView(params), status: 'left' }, params)
    expect(params.get('status')).toBe('left')
    params = serializeListView({ ...parseListView(params), status: 'active' }, params)
    expect(parseListView(params).status).toBe('active')
    expect(statusOf({ status: 'active' })).toBe('active')
  })
})
