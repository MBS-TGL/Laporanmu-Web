/**
 * Nama kelas ringkas untuk dokumen cetak: "9C Reguler Putra" → "9C",
 * "VIII A" → "VIIIA", "7" → "7".
 *
 * Satu sumber untuk kartu santri dan nomor rapor. Sebelumnya aturan ini hanya
 * hidup di `report-cards/print/adapters.ts`; menyalinnya ke kartu akan membuat
 * dua dokumen resmi memendekkan nama kelas dengan cara berbeda.
 */
export function shortClassName(name: string): string {
  const clean = name.trim()
  const roman = clean.match(/^(XII|XI|IX|VIII|VII|VI|IV|III|II|I|X|V)\s*([A-Za-z])?/i)
  if (roman) return `${roman[1].toUpperCase()}${roman[2] ? roman[2].toUpperCase() : ''}`
  // Huruf kelas hanya satu karakter tunggal ("9C", "12 A"). Tanpa batas kata,
  // "12 IPS 1" membaca "I" dari "IPS" sebagai huruf kelas.
  const numbered = clean.match(/^(\d+)(?:\s*([A-Za-z])(?![A-Za-z]))?/)
  if (numbered) return `${numbered[1]}${numbered[2] ? numbered[2].toUpperCase() : ''}`
  return clean.replace(/[\s/]/g, '').slice(0, 5).toUpperCase()
}
