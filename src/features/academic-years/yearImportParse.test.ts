import { describe, expect, it } from 'vitest'
import {
  getYearImportMessage,
  getYearImportStatus,
  parseYearDate,
  parseYearTable,
} from './yearImportParse'
import { semesterLabel } from './yearMeta'

const HEADERS = ['Nama Periode', 'Semester', 'Tanggal Mulai', 'Tanggal Selesai', 'Kurikulum', 'Deskripsi']

describe('semesterLabel', () => {
  it('memetakan nilai DB ke label Indonesia', () => {
    expect(semesterLabel('Odd')).toBe('Ganjil')
    expect(semesterLabel('Even')).toBe('Genap')
    expect(semesterLabel(null)).toBe('-')
    expect(semesterLabel('Ganjil')).toBe('Ganjil')
  })
})

describe('parseYearDate', () => {
  it('menerima format ISO dan tanggal Indonesia', () => {
    expect(parseYearDate('2026-07-13')).toBe('2026-07-13')
    expect(parseYearDate('13/07/2026')).toBe('2026-07-13')
    expect(parseYearDate('13-07-2026')).toBe('2026-07-13')
  })

  it('menolak tanggal tidak valid', () => {
    expect(parseYearDate('2026-02-30')).toBeNull()
    expect(parseYearDate('31/04/2026')).toBeNull()
    expect(parseYearDate('besok')).toBeNull()
    expect(parseYearDate('')).toBeNull()
  })
})

describe('parseYearTable', () => {
  it('mem-parse baris valid dan menormalkan semester/kurikulum', () => {
    const rows = parseYearTable(
      [
        HEADERS,
        ['2027/2028 Ganjil', 'Ganjil', '13/07/2027', '18/12/2027', 'Kurikulum Merdeka', 'Periode baru'],
        ['2027/2028 Genap', 'Even', '2028-01-03', '2028-06-17', 'K13', ''],
      ],
      { existingNames: new Set() },
    )
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({
      name: '2027/2028 Ganjil',
      semester: 'Odd',
      startDate: '2027-07-13',
      endDate: '2027-12-18',
      curriculum: 'Merdeka',
      duplicate: false,
      errors: [],
    })
    expect(rows[1]).toMatchObject({
      semester: 'Even',
      curriculum: 'K-13',
    })
    expect(getYearImportStatus(rows[0])).toBe('siap')
  })

  it('menandai duplikat terhadap data lama dan duplikat di dalam file', () => {
    const rows = parseYearTable(
      [
        HEADERS,
        ['2026/2027 Ganjil', 'Ganjil', '2026-07-13', '2026-12-20', '', ''],
        ['2026/2027 GANJIL', 'Ganjil', '2026-07-13', '2026-12-20', '', ''],
      ],
      { existingNames: new Set(['2026/2027 ganjil']) },
    )
    expect(rows[0].duplicate).toBe(true)
    expect(rows[1].duplicate).toBe(true)
    expect(getYearImportStatus(rows[0])).toBe('duplikat')
    expect(getYearImportMessage(rows[0])).toContain('sudah ada')
  })

  it('menandai error validasi dengan pesan yang jelas', () => {
    const rows = parseYearTable(
      [
        HEADERS,
        ['', 'Liburan', '2026-07-13', '2026-07-01', '', ''],
        ['2027/2028 Ganjil', '', '', '', '', ''],
      ],
      { existingNames: new Set() },
    )
    expect(getYearImportStatus(rows[0])).toBe('error')
    expect(rows[0].errors).toEqual(
      expect.arrayContaining([
        'Nama periode wajib diisi',
        'Semester "Liburan" tidak dikenal (pakai Ganjil/Genap)',
        'Tanggal selesai harus setelah tanggal mulai',
      ]),
    )
    expect(getYearImportStatus(rows[1])).toBe('error')
    expect(rows[1].errors).toEqual(
      expect.arrayContaining(['Semester wajib diisi (Ganjil/Genap)', 'Tanggal mulai wajib diisi']),
    )
  })

  it('melempar bila kolom nama periode tidak ada', () => {
    expect(() => parseYearTable([['Semester'], ['Ganjil']], { existingNames: new Set() })).toThrow(
      'Nama Periode',
    )
  })
})
