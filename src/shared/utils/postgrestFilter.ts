/**
 * Bersihkan teks untuk dipakai sebagai NILAI di dalam filter PostgREST
 * `.or('kolom.ilike.nilai,kolom2.ilike.nilai')`.
 *
 * Mengapa perlu: sintaks `.or()` memakai koma sebagai pemisah kondisi, dan
 * tanda kurung untuk pengelompokan. Kalau nilai pencarian mengandung karakter
 * itu, string filter menjadi rusak. Contoh nyata di aplikasi ini:
 *
 *   pengguna mengetik "Ahmad, Siti" di kotak cari Santri
 *   -> name.ilike.%Ahmad, Siti%,registration_code.ilike.%Ahmad, Siti%,...
 *   -> PostgREST memecahnya pada koma, potongan " Siti%" bukan kondisi sah
 *   -> respons 400, halaman menampilkan error, bukan hasil pencarian.
 *
 * Memilih MENGGANTI dengan spasi, bukan menghapus, agar "Ahmad, Siti" tetap
 * berarti dua kata, bukan "AhmadSiti".
 *
 * `%` dan `_` sengaja DIBIARKAN: keduanya wildcard LIKE yang wajar diketik
 * pengguna, dan tidak merusak sintaks `.or()`.
 *
 * Beda dengan `sanitizeScanCode()` yang menghapus semua non-alfanumerik:
 * fungsi itu untuk kode kartu (tanpa spasi), sedangkan pencarian nama butuh
 * spasi.
 */
export function sanitizeFilterTerm(value: string | null | undefined): string {
  if (!value) return ''
  return value
    .replace(/[,()\\"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Bungkus nilai untuk `ilike` dengan wildcard di kedua sisi, setelah
 * disanitasi. Mengembalikan string kosong bila nilai tidak menyisakan apa pun,
 * sehingga pemanggil bisa melewati `.or()` sama sekali (lebih baik daripada
 * mengirim filter kosong yang cocok ke semua baris).
 */
export function ilikeTerm(value: string | null | undefined): string {
  const clean = sanitizeFilterTerm(value)
  return clean ? `%${clean}%` : ''
}
