import type { Instrument } from './types'

/**
 * Angket dianggap terbit bila token-nya ada DAN belum kedaluwarsa.
 * Dipakai tabel `ManageTab` dan kartu ponselnya, jadi tinggal di satu modul:
 * kalau definisinya disalin, badge status bisa berbeda antara dua tampilan.
 */
export function isPublished(instrument: Instrument): boolean {
  return (
    instrument.is_published &&
    Boolean(instrument.token_expires_at) &&
    new Date(instrument.token_expires_at!) > new Date()
  )
}
