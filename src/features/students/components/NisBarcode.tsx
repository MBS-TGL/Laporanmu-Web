import { useEffect, useRef } from 'react'
import JsBarcode from 'jsbarcode'

/**
 * Barcode Code128 untuk NIS, dirender sebagai SVG.
 *
 * SVG, bukan canvas: vektor sehingga tajam saat dicetak. Ukuran intrinsik dari
 * jsbarcode dipertahankan (CSS hanya membatasi `max-width`/`max-height`), jadi
 * rasio tidak gepeng dan teks NIS di bawah batang tidak terpotong — versi
 * pertama memaksa `width:100%; height:12mm` pada canvas sehingga barcode
 * meluber dan angkanya terbelah tepi kartu.
 *
 * Nilai yang tidak bisa di-encode (mis. karakter aneh) dibiarkan kosong tanpa
 * merusak render: barcode adalah tambahan pada kartu, bukan isi utamanya, dan
 * NIS tetap tercetak di baris identitas.
 */
export function NisBarcode({ value }: { value: string }) {
  const ref = useRef<SVGSVGElement | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.innerHTML = ''
    try {
      JsBarcode(el, value, {
        format: 'CODE128',
        displayValue: true,
        fontSize: 13,
        textMargin: 1,
        margin: 0,
        height: 34,
        width: 1.7,
        background: 'transparent',
        lineColor: '#0f172a',
        xmlDocument: document,
      })
    } catch {
      // Biarkan kosong; lihat komentar di atas.
    }
  }, [value])

  return <svg ref={ref} className="student-card-barcode" role="img" aria-label={`Barcode NIS ${value}`} />
}
