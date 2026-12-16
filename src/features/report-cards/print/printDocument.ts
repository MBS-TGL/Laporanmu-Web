import { RAPORT_AR_FONT, RAPORT_SANS, RAPORT_SERIF, RAPORT_TYPESETTING_FONT } from './fonts'

const FONT_LINKS = [
  '<link rel="preconnect" href="https://fonts.googleapis.com">',
  '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
  '<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400..800&family=Amiri:wght@400;700&display=block" rel="stylesheet">',
].join('\n')

const pageSizeOf = (pageSize: 'a4' | 'f4') =>
  pageSize === 'f4' ? { w: '215mm', h: '330mm', at: '215mm 330mm' } : { w: '210mm', h: '297mm', at: 'A4' }

const padOf = (pageSize: 'a4' | 'f4') =>
  // Padding bawah bukan 0 supaya footer tidak menempel tepi kertas; ruang
  // ekstra diisi flex spacer sehingga footer tetap di dasar halaman.
  (pageSize === 'f4' ? '8mm 10mm 8mm 20mm' : '4mm 10mm 6mm 20mm')

/**
 * CSS dasar dokumen cetak — terpisah dari CSS aplikasi supaya aturan `@page`
 * global app (A4 + margin 10mm) tidak ikut menimpa ukuran kertas raport.
 */
export function printBaseCss(pageSize: 'a4' | 'f4'): string {
  const page = pageSizeOf(pageSize)
  return `
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #fff;
      color: #000;
      font-family: ${RAPORT_SERIF};
      font-size: 11pt;
      line-height: 1.4;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    img { max-width: 100%; height: auto; }
    table { border-collapse: collapse; }
    /*
     * Kartu rapor memakai min-height, BUKAN height tetap: rapor dengan banyak
     * baris (mis. capaian juz 30-25 + 1-5) harus mengalir ke halaman kedua.
     * Dengan height tetap, isi yang melebihi satu halaman meluber keluar kertas
     * dan hilang saat dicetak. Lebar tetap dipatok agar tidak menyusut.
     */
    .raport-card {
      position: relative;
      background: #fff !important;
      color: #000 !important;
      font-family: ${RAPORT_SERIF} !important;
      font-size: 11pt !important;
      line-height: 1.4 !important;
      width: ${page.w} !important;
      min-width: ${page.w} !important;
      min-height: ${page.h} !important;
      margin: 0 !important;
      padding: ${padOf(pageSize)} !important;
      box-sizing: border-box !important;
      box-shadow: none !important;
      display: flex !important;
      flex-direction: column !important;
      page-break-after: always;
      break-after: page;
    }
    .raport-card:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    /*
     * Rapor ujian memakai margin cetak yang lebih dekat ke file Excel
     * (kiri 18mm, kanan 9mm, atas 8-10mm, bawah 10mm). Bawah 10mm menjaga
     * tanda tangan tidak mepet tepi kertas. Rapor bulanan/umum tetap memakai
     * padding dasar di atas.
     */
    .raport-card.raport-card-exam {
      padding: ${pageSize === 'f4' ? '10mm 9mm 10mm 18mm' : '8mm 9mm 10mm 18mm'} !important;
      line-height: 1.3 !important;
    }
    /*
     * Aturan dasar kartu memakai Times 11pt/1.4 !important; pada rapor ujian
     * itu menimpa style inline dan membuat tinggi baris berbeda dari preview.
     * Samakan kembali dengan ExamCard.
     */
    .raport-card.raport-card-exam[data-lang="ar"] {
      font-family: ${RAPORT_TYPESETTING_FONT} !important;
      font-size: 14pt !important;
    }
    .raport-card.raport-card-exam[data-lang="id"] {
      font-family: ${RAPORT_SERIF} !important;
      font-size: 12pt !important;
    }
    .raport-card-exam .exam-signatures {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    /* Jangan memenggal satu baris tabel di tengah; header tabel diulang
       otomatis karena memakai <thead>. */
    .raport-card-body table tr { page-break-inside: avoid; break-inside: avoid; }
    .raport-card-body thead { display: table-header-group; }
    .raport-card-body { flex: 1 1 auto; min-height: 0; display: flex !important; flex-direction: column !important; }
    /*
     * Footer mengalir setelah isi, TANPA margin-top:auto. Dengan auto, footer
     * selalu menempel di dasar kertas sehingga rapor yang isinya lewat sedikit
     * mendorong SELURUH blok tanda tangan ke halaman 2 (halaman 2 berisi tanda
     * tangan saja). break-inside juga tidak 'avoid' agar blok boleh mengalir.
     */
    .raport-card-footer { flex-shrink: 0; display: flex !important; flex-direction: column !important; }
    .raport-print-metadata { font-family: ${RAPORT_SANS} !important; }
    .school-name-ar, .school-subtitle-ar, [dir="rtl"] {
      font-family: ${RAPORT_AR_FONT} !important;
      letter-spacing: normal !important;
    }
    .raport-signature-row {
      display: flex !important;
      flex-direction: row !important;
      justify-content: space-between !important;
      gap: 10px !important;
    }
    @page { size: ${page.at}; margin: 0; }
    @media print {
      /* Jangan patok tinggi body: isi yang lebih panjang dari satu halaman
         harus melanjutkan ke halaman berikutnya. Hanya lebarnya yang dipatok. */
      html, body { width: ${page.w}; }
      .raport-card { box-shadow: none !important; border: none !important; }
    }
  `
}

/** Path gambar relatif ("/logos/...") harus absolut agar tetap termuat di jendela cetak. */
function absolutizeAssets(html: string): string {
  return html.replace(/(src|href)="\/(?!\/)/g, `$1="${window.location.origin}/`)
}

export function buildPrintDocument(args: {
  cardsHtml: string
  pageSize: 'a4' | 'f4'
  title: string
}): string {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <title>${args.title}</title>
  ${FONT_LINKS}
  <style>${printBaseCss(args.pageSize)}</style>
</head>
<body>${absolutizeAssets(args.cardsHtml)}</body>
</html>`
}

/** Tunggu gambar logo selesai dimuat supaya tidak hilang saat dicetak. */
async function waitForImages(win: Window): Promise<void> {
  const images = Array.from(win.document.images)
  if (images.length === 0) return
  const decoded = Promise.all(
    images.map((image) =>
      image.complete ? Promise.resolve() : image.decode().catch(() => undefined),
    ),
  )
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, 1500))
  await Promise.race([decoded, timeout])
}

/**
 * Cetak lewat iframe tersembunyi. Sebelumnya jendela `about:blank` dibuka
 * sebagai tab terlihat; tab itu menampilkan kartu pada skala layar mentah
 * (tinggi F4 330mm) sehingga terlihat berbeda dari PreviewPage dan print
 * preview yang menyesuaikan skala. Dengan iframe, yang tampil hanya dialog
 * cetak dengan HTML/CSS yang sama persis.
 */
export function printCards(args: {
  cardsHtml: string
  pageSize: 'a4' | 'f4'
  title: string
}): boolean {
  document.querySelectorAll('iframe[data-raport-print-frame]').forEach((el) => el.remove())
  const frame = document.createElement('iframe')
  frame.setAttribute('data-raport-print-frame', '')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText =
    'position:fixed;left:-10000px;top:0;width:900px;height:1300px;border:0;pointer-events:none;'
  document.body.appendChild(frame)
  const win = frame.contentWindow
  const doc = win?.document
  if (!win || !doc) {
    frame.remove()
    return false
  }
  doc.open()
  doc.write(buildPrintDocument(args))
  doc.close()
  const run = () => {
    if (!frame.isConnected) return
    win.print()
  }
  let fallback = 0
  const cleanup = () => {
    window.clearTimeout(fallback)
    window.setTimeout(() => frame.remove(), 0)
  }
  win.addEventListener('afterprint', cleanup, { once: true })
  fallback = window.setTimeout(cleanup, 60000)
  if (doc.fonts?.ready) {
    doc.fonts.ready
      .then(async () => {
        try {
          if (doc.fonts.load) {
            await Promise.all([
              doc.fonts.load('400 16px Amiri'),
              doc.fonts.load('700 16px Amiri'),
            ])
          }
        } catch {
          // Abaikan bila load font spesifik gagal, lanjut print buffer
        }
        await waitForImages(win)
        window.setTimeout(run, 200)
      })
      .catch(() => window.setTimeout(run, 600))
  } else {
    void waitForImages(win).then(() => window.setTimeout(run, 200))
  }
  return true
}
