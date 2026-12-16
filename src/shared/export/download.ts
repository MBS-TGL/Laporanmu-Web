import { localDateOnly } from '../utils/dateOnly'

export type ExportCell = string | number | null | undefined

/** Lebar kolom Excel: cukup untuk isi terpanjang, dibatasi agar sheet tidak melebar. */
const MIN_COL_WIDTH = 10
const MAX_COL_WIDTH = 42
const MAX_SHEET_NAME = 31

function columnLetter(index: number): string {
  let letter = ''
  let n = index
  while (n >= 0) {
    letter = String.fromCharCode((n % 26) + 65) + letter
    n = Math.floor(n / 26) - 1
  }
  return letter
}

/**
 * Area autofilter untuk tabel yang baris headernya tidak di baris 1
 * (mis. sheet laporan dengan judul di atas). `headerRow` berbasis 0.
 */
export function autofilterRef(rowCount: number, columnCount: number, headerRow = 0): { ref: string } {
  const lastCol = columnLetter(Math.max(0, columnCount - 1))
  const lastRow = headerRow + 1 + Math.max(0, rowCount)
  return { ref: `A${headerRow + 1}:${lastCol}${lastRow}` }
}

/** Lebar kolom dari header + isi terpanjang, plus area autofilter di baris header. */
export function tableLayout(
  headers: string[],
  rows: ExportCell[][],
  headerRow = 0,
): { cols: { wch: number }[]; autofilter: { ref: string } } {
  const cols = headers.map((header, index) => {
    const longest = rows.reduce(
      (max, row) => Math.max(max, String(row[index] ?? '').length),
      header.length,
    )
    return { wch: Math.min(MAX_COL_WIDTH, Math.max(MIN_COL_WIDTH, longest + 2)) }
  })
  return { cols, autofilter: autofilterRef(rows.length, headers.length, headerRow) }
}

/** Excel menolak nama sheet berisi \ / ? * [ ] : dan lebih dari 31 karakter. */
export function sanitizeSheetName(name: string): string {
  const cleaned = name
    .replace(/[\\/?*[\]:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return (cleaned || 'Data').slice(0, MAX_SHEET_NAME)
}

/**
 * Unduh tabel sebagai .xlsx — lebar kolom mengikuti isi dan baris header bisa
 * langsung difilter. Tanggal ditambahkan ke nama file bila belum ada.
 */
export async function downloadXlsx(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: ExportCell[][],
): Promise<void> {
  const XLSX = await import('xlsx')
  const sheet = XLSX.utils.aoa_to_sheet([headers, ...rows])
  const layout = tableLayout(headers, rows)
  sheet['!cols'] = layout.cols
  sheet['!autofilter'] = layout.autofilter
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, sanitizeSheetName(sheetName))
  const dated = /\d{4}-\d{2}-\d{2}/.test(filename) ? filename : `${filename}-${localDateOnly()}`
  XLSX.writeFile(book, `${dated}.xlsx`)
}

const PDF_MARGIN = 32
const PDF_FOOTER_HEIGHT = 52
const PDF_LOGO_SIZE = 44

const NUMERIC_HEADER = /^(poin|jumlah|total|nominal|biaya|harga|nilai|stok|sisa|saldo|qty|terpakai|persen|%)/i
const CENTER_HEADER = /^(no|nis|nisn|tanggal|jam|kode|kode registrasi|kelas|semester|tingkat|status|jenis|gender)$/i

/** Identitas kop PDF. Kosong = dokumen tanpa kop (jangan mengarang nama sekolah). */
export interface PdfLetterhead {
  name: string
  /** Yayasan/lembaga induk di baris kop paling atas. Kosong = tidak dicetak. */
  agencyName?: string | null
  address?: string | null
  logoUrl?: string | null
  town?: string | null
  headmasterName?: string | null
}

/** Kode laporan untuk nomor dokumen: "Data Santri" → "DATA-SANTRI". */
export function reportCode(title: string): string {
  return (
    title
      .toUpperCase()
      .normalize('NFKD')
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24) || 'LAPORAN'
  )
}

/**
 * Nomor dokumen berbasis waktu (cadangan bila RPC `next_export_number` gagal).
 * Urutan resmi berasal dari penghitung DB per entity + tahun.
 */
export function reportDocumentNumber(title: string, date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  const stamp =
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  return `LAP/${reportCode(title)}/${stamp}`
}

/**
 * Lebar kolom PDF dari teks terpanjang yang diukur dengan font asli, bukan
 * jumlah karakter. `measure` biasanya `doc.getTextWidth`.
 */
export function pdfColumnWidths(
  headers: string[],
  rows: ExportCell[][],
  contentWidth: number,
  measure: (text: string) => number,
  options: { padding?: number; headerScale?: number; minWidth?: number } = {},
): number[] {
  const padding = options.padding ?? 14
  const headerScale = options.headerScale ?? 1.08
  const minWidth = options.minWidth ?? 26
  const needed = headers.map((header, index) => {
    const headerWidth = measure(header) * headerScale
    const bodyWidth = rows.reduce(
      (max, row) => Math.max(max, measure(String(row[index] ?? ''))),
      0,
    )
    return Math.max(minWidth, Math.max(headerWidth, bodyWidth) + padding)
  })
  const total = needed.reduce((sum, value) => sum + value, 0)
  if (total === 0) return headers.map(() => contentWidth / Math.max(1, headers.length))
  const widths = needed.map((value) => Math.floor((value * contentWidth) / total))
  const leftover = contentWidth - widths.reduce((sum, value) => sum + value, 0)
  if (widths.length > 0) widths[widths.length - 1] += leftover
  return widths
}

/** Perataan sel: angka ke kanan, kode/tanggal/nomor ke tengah, teks ke kiri. */
export function pdfColumnAlign(header: string): 'left' | 'center' | 'right' {
  if (NUMERIC_HEADER.test(header.trim())) return 'right'
  if (CENTER_HEADER.test(header.trim())) return 'center'
  return 'left'
}

const UPPERCASE_HEADER =
  /(^|\s)(nama|wali|santri|siswa|guru|pegawai|peminjam|petugas|penanggung|penyelenggara|musyrif|pengurus|ketua|mudabbir|inspektur|pembina|pengasuh|kepala|orang tua|pemberi|penerima|pemohon|pengaju|penguji|pengajar|penilai|pencatat|donatur)(\s|$)/i

/** Kolom identitas orang (nama, wali, santri, dst.) dicetak kapital di PDF. */
export function pdfUppercase(header: string): boolean {
  return UPPERCASE_HEADER.test(header.trim())
}

/** Logo kop hanya dipakai bila benar-benar bisa diambil (PNG/JPEG). */
async function loadLogo(url: string): Promise<{ dataUrl: string; format: 'PNG' | 'JPEG' } | null> {
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    const blob = await response.blob()
    const format: 'PNG' | 'JPEG' | null =
      blob.type === 'image/png' ? 'PNG' : blob.type === 'image/jpeg' ? 'JPEG' : null
    if (!format) return null
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result ?? ''))
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(blob)
    })
    return dataUrl ? { dataUrl, format } : null
  } catch {
    return null
  }
}

/**
 * Unduh tabel sebagai .pdf (jsPDF + autoTable, lazy import agar bundle utama
 * ringan). Orientasi landscape otomatis saat kolom > 4. Dengan `letterhead`
 * dokumen memakai kop sekolah (logo bila ada, nama, alamat, "Dokumen Resmi"),
 * lalu judul laporan + cakupan + pencetak, tabel bergaris dengan lebar kolom
 * terukur, dan footer nomor halaman.
 */
export async function downloadPdf(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: ExportCell[][],
  options: {
    title?: string
    subtitle?: string
    letterhead?: PdfLetterhead
    printedBy?: string | null
    documentNumber?: string
  } = {},
): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const autoTable = (await import('jspdf-autotable')).default
  const doc = new jsPDF({
    orientation: headers.length > 4 ? 'landscape' : 'portrait',
    unit: 'pt',
    format: 'a4',
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const contentWidth = pageWidth - PDF_MARGIN * 2
  const title = options.title ?? sheetName
  const printedAt = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const letterhead = options.letterhead
  const scopeLine = `Cakupan: ${options.subtitle ?? 'Semua data'} · Total ${rows.length.toLocaleString('id-ID')} baris`

  doc.setProperties({ title, subject: options.subtitle, creator: 'Laporanmu' })

  let tableStartY: number
  if (letterhead) {
    const top = PDF_MARGIN
    const logo = letterhead.logoUrl ? await loadLogo(letterhead.logoUrl) : null
    let logoHeight = 0
    if (logo) {
      try {
        const props = doc.getImageProperties(logo.dataUrl)
        const scale = Math.min(PDF_LOGO_SIZE / props.width, PDF_LOGO_SIZE / props.height)
        doc.addImage(logo.dataUrl, logo.format, PDF_MARGIN, top, props.width * scale, props.height * scale)
        logoHeight = props.height * scale
      } catch {
        logoHeight = 0
      }
    }

    const textX = logo ? PDF_MARGIN + PDF_LOGO_SIZE + 14 : PDF_MARGIN
    const textWidth = contentWidth - (textX - PDF_MARGIN) - 150

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    const agencyLines = letterhead.agencyName?.trim()
      ? doc.splitTextToSize(letterhead.agencyName.trim().toUpperCase(), textWidth).slice(0, 2)
      : []

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12.5)
    const nameLines = doc.splitTextToSize(letterhead.name.toUpperCase(), textWidth).slice(0, 2)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    const addressLines = letterhead.address
      ? doc.splitTextToSize(letterhead.address, textWidth).slice(0, 2)
      : []

    // Blok teks ditengahkan terhadap tinggi logo memakai tinggi visual glyph,
    // bukan jarak baseline (baseline membuat teks tampak naik).
    const agencyBlock = agencyLines.length > 0 ? agencyLines.length * 9.5 + 3 : 0
    const visualHeight =
      agencyBlock +
      (addressLines.length > 0
        ? 9 + (nameLines.length - 1) * 14 + 13 + (addressLines.length - 1) * 10 + 2
        : 9 + (nameLines.length - 1) * 14 + 3)
    const startY = logoHeight > 0 ? top + (logoHeight - visualHeight) / 2 : top + 2
    let cursor = startY

    if (agencyLines.length > 0) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(71, 85, 105)
      doc.text(agencyLines, textX, cursor + 8)
      cursor += agencyBlock
    }

    cursor += 9
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12.5)
    doc.setTextColor(15, 23, 42)
    doc.text(nameLines, textX, cursor)
    cursor += (nameLines.length - 1) * 14

    if (addressLines.length > 0) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8.5)
      doc.setTextColor(71, 85, 105)
      cursor += 13
      doc.text(addressLines, textX, cursor)
      cursor += (addressLines.length - 1) * 10
    }

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(100, 116, 139)
    doc.text('Dokumen Resmi', pageWidth - PDF_MARGIN, top + 10, { align: 'right' })
    if (options.documentNumber) {
      doc.text(`Nomor: ${options.documentNumber}`, pageWidth - PDF_MARGIN, top + 22, {
        align: 'right',
      })
      doc.text(`Dicetak: ${printedAt}`, pageWidth - PDF_MARGIN, top + 34, { align: 'right' })
    } else {
      doc.text(`Dicetak: ${printedAt}`, pageWidth - PDF_MARGIN, top + 22, { align: 'right' })
    }

    const ruleY = top + Math.max(logoHeight, cursor - top, options.documentNumber ? 30 : 0) + 10
    doc.setDrawColor(15, 23, 42)
    doc.setLineWidth(1.4)
    doc.line(PDF_MARGIN, ruleY, pageWidth - PDF_MARGIN, ruleY)
    doc.setLineWidth(0.6)
    doc.line(PDF_MARGIN, ruleY + 3, pageWidth - PDF_MARGIN, ruleY + 3)

    const reportTitle = /^laporan\b/i.test(title) ? title.toUpperCase() : `LAPORAN ${title.toUpperCase()}`
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(15, 23, 42)
    doc.setCharSpace(0.3)
    doc.text(reportTitle, PDF_MARGIN, ruleY + 23)
    doc.setCharSpace(0)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(71, 85, 105)
    doc.text(scopeLine, PDF_MARGIN, ruleY + 39)
    if (options.printedBy) {
      doc.text(`Dicetak oleh: ${options.printedBy}`, pageWidth - PDF_MARGIN, ruleY + 39, {
        align: 'right',
      })
    }
    tableStartY = ruleY + 52
  } else {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(15)
    doc.setTextColor(15, 23, 42)
    doc.text(title, PDF_MARGIN, 44)
    if (options.documentNumber) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8.5)
      doc.setTextColor(100, 116, 139)
      doc.text(`Nomor: ${options.documentNumber}`, pageWidth - PDF_MARGIN, 44, { align: 'right' })
    }

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(71, 85, 105)
    doc.text(scopeLine, PDF_MARGIN, 61)
    if (options.printedBy) {
      doc.text(`Dicetak oleh: ${options.printedBy}`, pageWidth - PDF_MARGIN, 61, { align: 'right' })
    }

    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.8)
    doc.line(PDF_MARGIN, 72, pageWidth - PDF_MARGIN, 72)
    tableStartY = 86
  }

  const fontSize = headers.length > 8 ? 7 : headers.length > 5 ? 7.5 : 8.5
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(fontSize)

  const body = rows.map((row) =>
    row.map((cell, index) => {
      if (cell == null || String(cell).trim() === '') return '—'
      const text = String(cell)
      return pdfUppercase(headers[index] ?? '') ? text.toUpperCase() : text
    }),
  )
  const widths = pdfColumnWidths(headers, body, contentWidth, (text) => doc.getTextWidth(text))

  const columnStyles: Record<number, { cellWidth: number; halign: 'left' | 'center' | 'right' }> = {}
  headers.forEach((header, index) => {
    columnStyles[index] = { cellWidth: widths[index], halign: pdfColumnAlign(header) }
  })

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: PDF_MARGIN, right: PDF_MARGIN, bottom: PDF_FOOTER_HEIGHT },
    tableWidth: contentWidth,
    head: [headers],
    body,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize,
      cellPadding: { top: 5, right: 6, bottom: 5, left: 6 },
      overflow: 'linebreak',
      lineColor: [226, 232, 240],
      lineWidth: 0.4,
      textColor: [51, 65, 85],
      valign: 'middle',
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [30, 41, 59],
      fontStyle: 'bold',
      fontSize,
      lineColor: [203, 213, 225],
      lineWidth: 0.5,
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles,
    rowPageBreak: 'avoid',
    showHead: 'everyPage',
  })

  const headmasterName = letterhead?.headmasterName?.trim() || null
  const headmasterTitle = 'Kepala Sekolah'
  const printedBy = options.printedBy?.trim() || null
  if (headmasterName || printedBy) {
    const lastY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? tableStartY
    const needsPage = lastY + 30 + 86 > pageHeight - PDF_FOOTER_HEIGHT
    if (needsPage) doc.addPage()
    const y = needsPage ? PDF_MARGIN + 24 : lastY + 30
    const leftCx = PDF_MARGIN + contentWidth * 0.26
    const rightCx = pageWidth - PDF_MARGIN - contentWidth * 0.26
    const placeDate = [letterhead?.town?.trim(), printedAt].filter(Boolean).join(', ')

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(51, 65, 85)
    doc.text(placeDate, rightCx, y, { align: 'center' })

    if (headmasterName) {
      doc.text('Mengetahui,', leftCx, y, { align: 'center' })
      doc.text(headmasterTitle, leftCx, y + 13, { align: 'center' })
      doc.setFont('helvetica', 'bold')
      doc.text(headmasterName, leftCx, y + 60, { align: 'center' })
      const width = doc.getTextWidth(headmasterName)
      doc.setDrawColor(51, 65, 85)
      doc.setLineWidth(0.6)
      doc.line(leftCx - width / 2 - 6, y + 63, leftCx + width / 2 + 6, y + 63)
    }

    if (printedBy) {
      doc.setFont('helvetica', 'normal')
      doc.text('Pembuat Laporan,', rightCx, y + 13, { align: 'center' })
      doc.setFont('helvetica', 'bold')
      doc.text(printedBy, rightCx, y + 60, { align: 'center' })
      const width = doc.getTextWidth(printedBy)
      doc.setDrawColor(51, 65, 85)
      doc.setLineWidth(0.6)
      doc.line(rightCx - width / 2 - 6, y + 63, rightCx + width / 2 + 6, y + 63)
    }
  }

  const pageCount = doc.getNumberOfPages()
  const footerLeft = letterhead ? `${title} · ${letterhead.name}` : 'Laporanmu'
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page)
    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.8)
    doc.line(PDF_MARGIN, pageHeight - 34, pageWidth - PDF_MARGIN, pageHeight - 34)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(100, 116, 139)
    doc.text(doc.splitTextToSize(footerLeft, contentWidth - 140)[0], PDF_MARGIN, pageHeight - 20)
    doc.text(`Halaman ${page} dari ${pageCount}`, pageWidth - PDF_MARGIN, pageHeight - 20, {
      align: 'right',
    })
  }

  doc.save(`${filename}.pdf`)
}

export { downloadCsv } from '../../shared/utils/csv'
