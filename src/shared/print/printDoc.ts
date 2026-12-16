import { printCards } from '../../features/report-cards/print/printDocument'
import { escapeHtml } from './docPrint'

export type DocPaper = 'a4' | 'f4'

/**
 * Cetak dokumen multi-halaman (daftar hadir, kartu, label).
 *
 * Memakai mesin cetak rapor (`printCards`): iframe tersembunyi, CSS terpisah
 * dari aplikasi, dan menunggu font/gambar sebelum `print()`. Ukuran kertas
 * ditentukan elemen halaman di dalam HTML, jadi `printBaseCss` rapor tidak
 * ikut dipakai (itu mengunci margin rapor, bukan margin dokumen ini).
 *
 * Pemisah halaman ada di `docSheetCss()`; sertakan hasilnya di HTML dokumen.
 */
export function printDocSheets(args: {
  sheetsHtml: string
  paper: DocPaper
  title: string
}): boolean {
  const html = args.sheetsHtml.replace(/(src|href)="\/(?!\/)/g, `$1="${window.location.origin}/`)
  return printCards({
    cardsHtml: html,
    pageSize: args.paper,
    title: escapeHtml(args.title),
  })
}

/** CSS halaman dokumen; wajib disertakan pada HTML yang dicetak. */
export function docSheetCss(paper: DocPaper): string {
  const size = paper === 'f4' ? { w: '215mm', h: '330mm', at: '215mm 330mm' } : { w: '210mm', h: '297mm', at: 'A4' }
  return `
    .doc-sheet { page-break-after: always; break-after: page; }
    .doc-sheet:last-child { page-break-after: auto; break-after: auto; }
    .doc-grid { page-break-inside: avoid; break-inside: avoid; }
    @page { size: ${size.at}; margin: 0; }
    @media print {
      html, body { width: ${size.w}; height: ${size.h}; }
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  `
}
