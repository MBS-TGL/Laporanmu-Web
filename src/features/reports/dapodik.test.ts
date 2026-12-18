import { describe, expect, it } from 'vitest'
import {
  DAPODIK_HEADERS,
  dapodikTable,
  validateDapodikRows,
  type DapodikExportRow,
} from './dapodik'

const row = (overrides: Partial<DapodikExportRow> = {}): DapodikExportRow => ({
  registration_code: 'REG-1',
  nisn: '1234567890',
  nik: '3201234567890123',
  name: 'Ahmad',
  gender: 'L',
  birth_place: 'Bogor',
  birth_date: '2012-05-01',
  religion: 'Islam',
  address: 'Jl. Merdeka',
  class_name: '7A',
  kk_number: '3201000000000001',
  guardian_name: 'Budi',
  phone: '08123456789',
  ...overrides,
})

describe('dapodikTable', () => {
  it('memakai header kolom resmi tanpa rename', () => {
    const table = dapodikTable([row()])
    expect(table.headers).toEqual(DAPODIK_HEADERS)
    expect(table.rows[0][0]).toBe('1234567890')
    expect(table.rows[0][3]).toBe('Laki-laki')
  })
})

describe('validateDapodikRows', () => {
  it('melaporkan field wajib yang kosong per baris', () => {
    const issues = validateDapodikRows([
      row(),
      row({ name: 'Bilal', nisn: null, nik: '', class_name: null, birth_date: null }),
    ])
    expect(issues).toHaveLength(1)
    expect(issues[0].rowNumber).toBe(2)
    expect(issues[0].missing).toEqual(['NISN', 'NIK', 'Tanggal Lahir', 'Nama Rombel'])
  })

  it('memeriksa panjang NISN dan NIK', () => {
    const issues = validateDapodikRows([row({ nisn: '123', nik: '1234' })])
    expect(issues[0].missing).toContain('NISN harus 10 digit')
    expect(issues[0].missing).toContain('NIK harus 16 digit')
  })
})
