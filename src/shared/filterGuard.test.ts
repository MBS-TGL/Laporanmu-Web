import { describe, expect, it } from 'vitest'

/**
 * Penjaga: nilai pencarian TIDAK BOLEH diinterpolasi mentah ke filter
 * PostgREST (`ilike.<nilai>`).
 *
 * Sintaks `.or('a.ilike.X,b.ilike.X')` memakai koma sebagai pemisah kondisi
 * dan tanda kurung untuk pengelompokan. Nilai yang mengandung keduanya akan
 * memecah filter: PostgREST membalas 400 dan halaman menampilkan error, bukan
 * hasil pencarian. Kasus nyata: pengguna mencari "Ahmad, Siti" di halaman
 * Santri, atau catatan konseling yang memang bebas teks.
 *
 * Aturan yang ditegakkan: setiap variabel yang diinterpolasi ke dalam `ilike.`
 * harus berasal dari `ilikeTerm(...)` atau `sanitizeScanCode(...)`. Variabel
 * lain (mis. `search` mentah, atau `term` yang dibentuk manual) ditolak.
 */

const modules = import.meta.glob('../../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
}

/** Nama variabel yang nilainya berasal dari sanitizer mana pun di file ini. */
function safeVariables(code: string): Set<string> {
  const safe = new Set<string>()
  for (const m of code.matchAll(
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:ilikeTerm|sanitizeFilterTerm|sanitizeScanCode)\s*\(/g,
  )) {
    safe.add(m[1])
  }
  return safe
}

/**
 * Interpolasi ke `ilike.` yang variabelnya tidak berasal dari sanitizer.
 * Mengembalikan potongan pola, mis. `ilike.%${search}%`.
 */
function unsanitizedIlikeUses(source: string): string[] {
  const code = stripComments(source)
  const safe = safeVariables(code)
  const hits: string[] = []
  for (const m of code.matchAll(/ilike\.%?\$\{\s*([A-Za-z_$][\w$]*)\s*\}%?/g)) {
    if (!safe.has(m[1])) hits.push(m[0])
  }
  return hits
}

describe('filter ilike memakai nilai tersanitasi', () => {
  it('tidak ada interpolasi mentah ke ilike di src', () => {
    const offenders: string[] = []
    for (const [path, source] of Object.entries(modules)) {
      if (path.includes('.test.')) continue
      const hits = unsanitizedIlikeUses(source)
      if (hits.length) offenders.push(`${path}: ${[...new Set(hits)].join(', ')}`)
    }
    expect(offenders).toEqual([])
  })

  it('helper penjaga benar-benar menangkap pelanggaran', () => {
    // Agar test di atas tidak lolos hanya karena regex-nya tidak pernah cocok.
    expect(
      unsanitizedIlikeUses('const term = `%${search}%`\nquery.or(`name.ilike.${term}`)'),
    ).toHaveLength(1)
    expect(unsanitizedIlikeUses('query.or(`name.ilike.%${search}%`)')).toHaveLength(1)

    // Bentuk yang sudah benar tidak boleh dilaporkan.
    expect(
      unsanitizedIlikeUses('const searchTerm = ilikeTerm(search)\nquery.or(`name.ilike.${searchTerm}`)'),
    ).toHaveLength(0)
    expect(
      unsanitizedIlikeUses('const value = sanitizeScanCode(code)\nquery.or(`nis.ilike.${value}`)'),
    ).toHaveLength(0)
    // Komentar tidak boleh dianggap pelanggaran.
    expect(unsanitizedIlikeUses('// name.ilike.${search}% di komentar')).toHaveLength(0)
  })
})
