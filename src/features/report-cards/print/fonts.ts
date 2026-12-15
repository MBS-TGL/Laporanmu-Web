/**
 * Font stacks used across preview, print, and PDF — web fonts first for cross-platform parity.
 *
 * Impor subset `arabic` Amiri di sini (bukan di `main.tsx`) supaya berkas font
 * Arab hanya terunduh bersama chunk rapor. Preview rapor merender teks Arab di
 * layar (`RAPORT_AR_FONT`), jadi tanpa impor ini glyph jatuh ke serif sistem.
 * Dokumen cetak & PDF tetap memakai Google Fonts di `RAPORT_FONT_LINKS`
 * karena jendela cetak adalah dokumen terpisah.
 */
import '@fontsource/amiri/arabic-400.css'
import '@fontsource/amiri/arabic-700.css'

export const RAPORT_SERIF = "'Times New Roman', Times, serif"
export const RAPORT_AR_FONT = "'Amiri', 'Arial Unicode MS', serif"
/**
 * Font Arabic isi rapor ujian, mengikuti file Excel. Keduanya font lokal
 * Windows (Traditional Arabic / Arabic Typesetting); perangkat tanpa font itu
 * jatuh ke Amiri yang sudah dibundel.
 */
export const RAPORT_TRADITIONAL_FONT =
  "'Traditional Arabic', 'Arabic Typesetting', 'Amiri', 'Arial Unicode MS', serif"
/** Font isi rapor ujian berbahasa Arab (mengikuti Excel: Arabic Typesetting 16pt). */
export const RAPORT_TYPESETTING_FONT =
  "'Arabic Typesetting', 'Traditional Arabic', 'Amiri', 'Arial Unicode MS', serif"
export const RAPORT_SANS = "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"

/** Google Fonts loaded for raport (preview, print window, Browserless PDF). */
export const RAPORT_FONT_LINKS = [
  'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400..800&family=Amiri:wght@400;700&display=block',
].map((href) => `<link rel="preconnect" href="https://fonts.googleapis.com">
   <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
   <link href="${href}" rel="stylesheet">`).join('\n')

/** Preload raport fonts in the current document before PDF capture. */
export const preloadRaportFonts = async () => {
  if (!document.fonts?.load) return
  try {
    await Promise.all([
      document.fonts.load('400 16px "Times New Roman"'),
      document.fonts.load('700 16px "Times New Roman"'),
      document.fonts.load('400 16px Amiri'),
      document.fonts.load('700 16px Amiri'),
      document.fonts.load('400 16px "Plus Jakarta Sans"'),
      document.fonts.load('700 16px "Plus Jakarta Sans"'),
    ])
    await document.fonts.ready
  } catch (e) {
    console.warn('[Raport] Font preload warning:', e)
  }
}
