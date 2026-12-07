/**
 * Jumlah halaman dari tinggi kartu rapor.
 *
 * `0`/belum terukur dianggap satu halaman: lebih baik tidak menggambar garis
 * daripada menebak rapor berhalaman banyak.
 *
 * Sebelumnya pratinjau mengirim batas maksimum (4) sebagai jumlah halaman,
 * sehingga rapor satu halaman pun menampilkan garis "Batas halaman 1..3" yang
 * tidak pernah dilalui isi — menyesatkan saat memeriksa hasil cetak.
 */
export function pageCountOf(cardHeight: number, pageHeight: number): number {
  if (!(cardHeight > 0) || !(pageHeight > 0)) return 1
  return Math.max(1, Math.ceil(cardHeight / pageHeight))
}
