import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { StudentIdCard } from './StudentCards'
import { barcodeValue, birthLine, formatCode } from '../card'
import { shortClassName } from '../../../shared/utils/className'
import type { Student } from '../types'

/** Santri tiruan untuk render — hanya field yang dibaca kartu. */
const student = {
  id: 's1',
  registration_code: 'REG-8HQU-Q64H',
  nis: '511',
  nisn: '0099887766',
  name: 'A. Muazzam Al Rozi',
  gender: 'L' as const,
  status: 'active' as const,
  total_points: 0,
  class_id: 'c1',
  dorm_id: null,
  classes: { name: '9C Reguler Putra' },
  photo_url: null,
  birth_place: 'MBS Tanggul',
  birth_date: '2011-05-12',
  address: 'Jl. Pesantren No. 1, Tanggul',
} as unknown as Student

/**
 * Kartu pelajar adalah dokumen cetak, jadi yang diuji adalah isi markup yang
 * benar-benar tercetak: identitas, NIS, NISN, kelas ringkas, dan tidak adanya
 * QR portal/PIN/tahun ajaran.
 */
function render(): string {
  return renderToStaticMarkup(
    createElement(StudentIdCard, {
      student,
      schoolName: 'Muhammadiyah Boarding School (MBS) Tanggul',
      logoUrl: null,
    }),
  )
}

describe('kartu pelajar', () => {
  it('mencetak identitas sekolah, nama, NIS, NISN, dan kelas ringkas', () => {
    const html = render()
    expect(html).toContain('Muhammadiyah Boarding School')
    expect(html).toContain('Kartu Pelajar')
    expect(html).toContain('A. Muazzam Al Rozi')
    expect(html).toContain('511')
    expect(html).toContain('0099887766')
    // Kelas dipendekkan: "9C Reguler Putra" -> "9C"
    expect(html).toContain('9C')
    expect(html).not.toContain('Reguler Putra')
  })

  it('mencetak TTL, jenis kelamin, dan alamat', () => {
    const html = render()
    expect(html).toContain('MBS Tanggul')
    expect(html).toContain('2011')
    expect(html).toContain('Laki-laki')
    expect(html).toContain('Jl. Pesantren No. 1')
  })

  it('tidak mencetak tahun ajaran (berubah tiap tahun, NIS/NISN tetap)', () => {
    expect(render()).not.toContain('Tahun')
  })

  it('tidak mencetak QR portal maupun PIN', () => {
    const html = render()
    expect(html).not.toContain('portal wali')
    expect(html).not.toContain('PIN')
    expect(html).not.toContain('qrcode')
    expect(html).toContain('student-card-barcode')
  })

  it('memakai fallback inisial saat foto belum ada', () => {
    expect(render()).toContain('>A<')
  })
})

describe('helper kartu', () => {
  it('formatCode memberi XXX-XXXX-XXXX', () => {
    expect(formatCode('REG-8HQU-Q64H')).toBe('REG-8HQU-Q64H')
    expect(formatCode('AB12')).toBe('AB1-2')
    expect(formatCode('ABCDEFGHIJKLMN')).toBe('ABC-DEFG-HIJK')
  })

  it('barcode memakai kode registrasi (unik), bukan NIS; NIS hanya cadangan', () => {
    expect(barcodeValue(student)).toBe('REG-8HQU-Q64H')
    expect(barcodeValue({ ...student, registration_code: '  ' })).toBe('511')
    expect(barcodeValue({ ...student, registration_code: '  ', nis: null })).toBeNull()
  })

  it('birthLine menggabungkan tempat dan tanggal, bagian kosong dilewati', () => {
    expect(birthLine(student)).toBe('MBS Tanggul, 12 Mei 2011')
    expect(birthLine({ birth_place: null, birth_date: '2011-05-12' })).toBe('12 Mei 2011')
    expect(birthLine({ birth_place: 'MBS Tanggul', birth_date: null })).toBe('MBS Tanggul')
    expect(birthLine({ birth_place: null, birth_date: null })).toBe('')
  })
})

describe('shortClassName', () => {
  it('memendekkan nama kelas tanpa program', () => {
    expect(shortClassName('9C Reguler Putra')).toBe('9C')
    expect(shortClassName('7A')).toBe('7A')
    expect(shortClassName('VIII A')).toBe('VIIIA')
    expect(shortClassName('12 IPS 1')).toBe('12')
  })
})
