import { describe, expect, it } from 'vitest'
import { printBaseCss } from './printDocument'

/**
 * Regresi: kartu rapor pernah memakai `height` tepat satu halaman, sehingga
 * rapor dengan banyak baris (mis. capaian juz 30-25 + 1-5) meluber keluar
 * kertas dan hilang saat dicetak. Tinggi harus `min-height`.
 */
describe('printBaseCss — rapor boleh lebih dari satu halaman', () => {
  for (const size of ['a4', 'f4'] as const) {
    describe(size, () => {
      const css = printBaseCss(size)
      // Ambil hanya blok aturan .raport-card (bukan .raport-card-body/footer).
      const cardBlock = css.slice(css.indexOf('.raport-card {'), css.indexOf('.raport-card:last-child'))

      it('tidak mematok tinggi kartu', () => {
        expect(cardBlock).not.toMatch(/(^|[^-])height:/)
      })

      it('memakai min-height setinggi kertas', () => {
        expect(cardBlock).toMatch(/min-height:/)
      })

      it('lebar tetap dipatok agar tidak menyusut', () => {
        expect(cardBlock).toMatch(/width:/)
        expect(cardBlock).toMatch(/min-width:/)
      })
    })
  }

  it('baris tabel tidak dipenggal di tengah', () => {
    const css = printBaseCss('f4')
    expect(css).toMatch(/page-break-inside: avoid/)
    expect(css).toMatch(/break-inside: avoid/)
  })

  it('header tabel diulang saat tabel berlanjut ke halaman berikutnya', () => {
    expect(printBaseCss('f4')).toMatch(/table-header-group/)
  })

  it('footer mengalir bersama isi, tidak dipaksa melompat utuh', () => {
    const css = printBaseCss('f4')
    const footer = css.slice(css.indexOf('.raport-card-footer'))
    const rule = footer.slice(0, footer.indexOf('}') + 1)
    // Tanpa margin-top:auto: kalau menempel di dasar kertas, isi yang lewat
    // sedikit mendorong seluruh tanda tangan ke halaman 2.
    expect(rule).not.toMatch(/margin-top:\s*auto/)
    // Tanpa break-inside: avoid: blok boleh mengalir, bukan melompat utuh.
    expect(rule).not.toMatch(/break-inside:\s*avoid/)
  })

  it('baris tabel tetap tidak boleh terbelah', () => {
    expect(printBaseCss('f4')).toMatch(
      /\.raport-card-body table tr \{[^}]*break-inside:\s*avoid/,
    )
  })

  /**
   * Regresi: pada A4 (124px lebih pendek dari F4) blok footer — QR + nomor
   * rapor — terdorong sendirian ke halaman 2. Padding bawah dipangkas ke 0
   * supaya sisa ruang tidak habis hanya untuk margin.
   */
  it('padding bawah kertas 0 pada A4 dan F4', () => {
    for (const size of ['a4', 'f4'] as const) {
      const css = printBaseCss(size)
      const match = css.match(/\.raport-card \{[\s\S]*?padding:\s*([^;]+);/)
      expect(match).not.toBeNull()
      const parts = match![1].trim().split(/\s+/)
      // padding: atas kanan bawah kiri
      expect(parts[2]).toBe('0')
    }
  })
})
