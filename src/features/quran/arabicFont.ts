/**
 * Font teks Arab Al-Qur'an.
 *
 * Amiri dipilih karena naskh klasik dengan dukungan harakat lengkap —
 * teks Utsmani butuh bentuk huruf yang benar, bukan sekadar glyph Arab.
 * Memakai font UI (Plus Jakarta Sans) membuat harakat menumpuk/tidak terbaca.
 *
 * `amiri-quran` (varian khusus mushaf) belum terpasang; Amiri reguler
 * sudah cukup dan konsisten dengan rapor pondok
 * (`report-cards/print/fonts.ts` memakai Amiri juga).
 */
// Subset `arabic` saja: halaman ini tidak menampilkan teks Latin dengan Amiri,
// dan subset latin/latin-ext menambah 8 berkas yang tidak pernah dipakai.
import '@fontsource/amiri/arabic-400.css'
import '@fontsource/amiri/arabic-700.css'

export const QURAN_AR_FONT = "'Amiri', 'Scheherazade New', 'Traditional Arabic', serif"

/**
 * Ukuran & jarak baris teks Utsmani. Harakat butuh ruang vertikal lebih
 * besar daripada teks Latin; `lineHeight` < 2 membuat tanda atas bertabrakan
 * dengan baris sebelumnya.
 */
export const QURAN_AR_STYLE = {
  fontFamily: QURAN_AR_FONT,
  /**
   * `isolate` penting: tanpa ini, glyph Arab bisa ikut shaping dengan
   * angka Latin di sekitarnya (nomor ayat) dan merusak kata.
   */
  unicodeBidi: 'isolate' as const,
  /** Kerning & ligatur aktif — wajib untuk sambungan huruf yang benar. */
  fontKerning: 'normal' as const,
  fontVariantLigatures: 'normal' as const,
}
