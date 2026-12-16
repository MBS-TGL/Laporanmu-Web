import { describe, expect, it } from 'vitest'
import {
  autofilterRef,
  pdfColumnAlign,
  pdfColumnWidths,
  pdfUppercase,
  reportCode,
  reportDocumentNumber,
  sanitizeSheetName,
  tableLayout,
} from './download'

describe('tableLayout', () => {
  it('lebar kolom mengikuti isi terpanjang dengan batas minimum dan maksimum', () => {
    const { cols } = tableLayout(['No', 'Nama'], [['1', 'A'.repeat(60)], ['2', 'Budi']])

    expect(cols).toHaveLength(2)
    expect(cols[0].wch).toBe(10)
    expect(cols[1].wch).toBe(42)
  })

  it('autofilter mencakup baris header sampai baris terakhir', () => {
    const { autofilter } = tableLayout(['Nama', 'NIS', 'Kelas'], [['A', '1', '7A'], ['B', '2', '7B']])

    expect(autofilter.ref).toBe('A1:C3')
  })

  it('menempatkan autofilter setelah baris judul laporan', () => {
    expect(autofilterRef(5, 2, 3).ref).toBe('A4:B9')
  })

  it('memakai huruf kolom ganda setelah Z', () => {
    expect(autofilterRef(0, 28).ref).toBe('A1:AB1')
  })
})

describe('sanitizeSheetName', () => {
  it('membuang karakter yang ditolak Excel', () => {
    expect(sanitizeSheetName('Data [Santri]/2026:1')).toBe('Data Santri 2026 1')
  })

  it('memotong nama menjadi 31 karakter', () => {
    expect(sanitizeSheetName('X'.repeat(50))).toHaveLength(31)
  })

  it('memberi nama cadangan saat kosong', () => {
    expect(sanitizeSheetName('   ')).toBe('Data')
  })
})

describe('reportCode', () => {
  it('mengubah judul laporan menjadi kode huruf besar', () => {
    expect(reportCode('Data Santri')).toBe('DATA-SANTRI')
    expect(reportCode('Mutasi & Pindah Kelas')).toBe('MUTASI-PINDAH-KELAS')
  })

  it('mengembalikan kode cadangan bila judul tanpa huruf atau angka', () => {
    expect(reportCode('---')).toBe('LAPORAN')
  })
})

describe('reportDocumentNumber', () => {
  it('memakai kode judul dan cap waktu', () => {
    const number = reportDocumentNumber('Data Santri', new Date(2026, 11, 14, 14, 32, 5))

    expect(number).toBe('LAP/DATA-SANTRI/20261214-143205')
  })

  it('memberi kode cadangan saat judul tidak punya huruf atau angka', () => {
    const number = reportDocumentNumber('---', new Date(2026, 0, 2, 3, 4, 5))

    expect(number).toBe('LAP/LAPORAN/20260102-030405')
  })
})

describe('pdfColumnWidths', () => {
  const measure = (text: string) => text.length * 4

  it('mengisi lebar konten penuh dan memberi kolom teks lebih lebar', () => {
    const widths = pdfColumnWidths(['Poin', 'Nama'], [['40', 'MUHAMMAD AFRIZAL']], 400, measure)

    expect(widths.reduce((sum, width) => sum + width, 0)).toBe(400)
    expect(widths[1]).toBeGreaterThan(widths[0])
  })

  it('menghitung dari teks terpanjang, bukan rata-rata', () => {
    const rows = [['X'.repeat(36), 'B'], ...Array.from({ length: 9 }, () => ['a', 'b'])]
    const widths = pdfColumnWidths(['Kode', 'Nama'], rows, 400, measure)

    expect(widths[0]).toBeGreaterThan(widths[1] * 2)
  })

  it('menjaga lebar minimum untuk kolom pendek', () => {
    const widths = pdfColumnWidths(['No', 'Nama'], [['1', 'Budi']], 400, measure, { minWidth: 60 })

    expect(Math.min(...widths)).toBeGreaterThanOrEqual(60)
  })
})

describe('pdfUppercase', () => {
  it('mengkapitalkan kolom identitas orang', () => {
    expect(pdfUppercase('Nama')).toBe(true)
    expect(pdfUppercase('Nama Santri')).toBe(true)
    expect(pdfUppercase('Wali')).toBe(true)
    expect(pdfUppercase('Nama Pegawai')).toBe(true)
    expect(pdfUppercase('Peminjam')).toBe(true)
    expect(pdfUppercase('Penanggung Jawab')).toBe(true)
  })

  it('mengkapitalkan kolom nama orang tambahan (Dorms, dll.)', () => {
    expect(pdfUppercase('Musyrif')).toBe(true)
    expect(pdfUppercase('Pengurus Kamar')).toBe(true)
    expect(pdfUppercase('Ketua Kamar')).toBe(true)
    expect(pdfUppercase('Mudabbir')).toBe(true)
    expect(pdfUppercase('Inspektur')).toBe(true)
    expect(pdfUppercase('Kepala Sekolah')).toBe(true)
    expect(pdfUppercase('Orang Tua')).toBe(true)
    expect(pdfUppercase('Pemberi')).toBe(true)
    expect(pdfUppercase('Penerima')).toBe(true)
    expect(pdfUppercase('Donatur')).toBe(true)
  })

  it('tidak mengubah kolom lain', () => {
    expect(pdfUppercase('Kode Registrasi')).toBe(false)
    expect(pdfUppercase('Kelas')).toBe(false)
    expect(pdfUppercase('Status')).toBe(false)
    expect(pdfUppercase('Keterangan')).toBe(false)
  })
})

describe('pdfColumnAlign', () => {
  it('angka ke kanan, kode dan tanggal ke tengah, teks ke kiri', () => {
    expect(pdfColumnAlign('Poin')).toBe('right')
    expect(pdfColumnAlign('Jumlah')).toBe('right')
    expect(pdfColumnAlign('NISN')).toBe('center')
    expect(pdfColumnAlign('Kode Registrasi')).toBe('center')
    expect(pdfColumnAlign('Tanggal')).toBe('center')
    expect(pdfColumnAlign('Nama')).toBe('left')
    expect(pdfColumnAlign('Wali')).toBe('left')
  })
})
