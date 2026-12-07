import { describe, expect, it } from 'vitest'
import { pageCountOf } from './pageCount'

/**
 * Jumlah halaman menentukan garis yang digambar di pratinjau. Dulu pemanggil
 * mengirim BATAS MAKSIMUM (4), bukan jumlah nyata, sehingga rapor satu halaman
 * pun menampilkan tiga garis batas palsu.
 */
describe('pageCountOf', () => {
  it('kartu setinggi satu halaman = 1 halaman', () => {
    expect(pageCountOf(1123, 1123)).toBe(1)
    expect(pageCountOf(1100, 1123)).toBe(1)
  })

  it('kelebihan sedikit pun sudah halaman kedua', () => {
    expect(pageCountOf(1124, 1123)).toBe(2)
    expect(pageCountOf(1250, 1247)).toBe(2)
  })

  it('membulatkan ke atas', () => {
    expect(pageCountOf(3400, 1123)).toBe(4)
    expect(pageCountOf(2247, 1123)).toBe(3)
  })

  it('belum terukur dianggap satu halaman, bukan menebak', () => {
    expect(pageCountOf(0, 1123)).toBe(1)
    expect(pageCountOf(-5, 1123)).toBe(1)
    expect(pageCountOf(1000, 0)).toBe(1)
  })
})
