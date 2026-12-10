import dayjs from 'dayjs'
import 'dayjs/locale/id'
import type { Student } from './types'

/** Kode registrasi → XXX-XXXX-XXXX (format sama dengan kartu portal & portal wali). */
export function formatCode(raw: string): string {
  const clean = raw.replace(/-/g, '').toUpperCase().slice(0, 11)
  const parts = [clean.slice(0, 3), clean.slice(3, 7), clean.slice(7, 11)].filter(Boolean)
  return parts.join('-')
}

/**
 * URL cek mandiri (portal wali) dari kode registrasi. Origin dibaca saat
 * dipanggil; di luar browser (pratinjau/uji) memakai origin kosong sehingga
 * hasilnya path relatif, bukan melempar `window is not defined`.
 */
export function checkUrl(registrationCode: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  return `${origin}/check?code=${encodeURIComponent(registrationCode)}`
}

/**
 * Nilai barcode kartu pelajar: kode registrasi, BUKAN NIS.
 *
 * Kode registrasi unik per santri (dipakai juga oleh QR portal), sedangkan NIS
 * tidak dijamin unik di database ini — dua santri bisa punya NIS sama atau
 * kosong, dan barcode identik membuat kartu tidak bisa dibedakan saat dipindai.
 */
export function barcodeValue(student: Student): string | null {
  const code = student.registration_code?.trim()
  if (code) return code.replace(/\s/g, '').toUpperCase()
  const nis = student.nis?.trim()
  return nis || null
}

/** "MBS Tanggul, 12 Mei 2011" — TTL satu baris; bagian kosong dilewati.
 *  Locale diset eksplisit: hasil dokumen cetak tidak boleh bergantung pada
 *  apakah modul lain sudah memanggil `dayjs.locale('id')` lebih dulu. */
export function birthLine(student: Pick<Student, 'birth_place' | 'birth_date'>): string {
  const date = student.birth_date ? dayjs(student.birth_date).locale('id').format('D MMMM YYYY') : ''
  return [student.birth_place?.trim(), date].filter(Boolean).join(', ')
}
