/**
 * Bersihkan kode hasil pindai kartu sebelum dipakai di filter PostgREST.
 *
 * Sumbernya teks bebas (URL `/check?code=...` atau tempelan manual), sedangkan
 * `.or('a.ilike.X,b.ilike.X')` memakai koma dan tanda kurung sebagai sintaks.
 * Tanpa sanitasi, kode berisi koma/tanda kurung bisa memecah filter atau
 * mencocokkan kolom lain.
 */
export function sanitizeScanCode(code: string): string {
  return code.trim().replace(/[^A-Za-z0-9-]/g, '')
}
