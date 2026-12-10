import { describe, expect, it } from 'vitest'

/**
 * Penjaga: nilai pencarian TIDAK BOLEH diinterpolasi mentah ke filter
 * PostgREST (`.or(...)`, `.and(...)`, `.not(...)`).
 *
 * Sintaks itu memakai koma sebagai pemisah kondisi dan tanda kurung untuk
 * pengelompokan. Nilai yang mengandung keduanya memecah filter: PostgREST
 * membalas 400 dan halaman menampilkan error, bukan hasil pencarian. Kasus
 * nyata: mencari "Ahmad, Siti" di halaman Santri, atau catatan konseling yang
 * memang bebas teks.
 *
 * Aturan yang ditegakkan: setiap variabel yang diinterpolasi ke dalam literal
 * filter wajib berasal dari `ilikeTerm(...)`, `sanitizeFilterTerm(...)`, atau
 * `sanitizeScanCode(...)`.
 *
 * Versi sebelumnya hanya memeriksa pola `ilike.${x}`, sehingga
 * `name.eq.${userInput}` lolos tanpa diperiksa. Sekarang operator apa pun
 * (`eq`, `in`, `is`, `gte`, `like`, …) ikut diperiksa, dan ada asersi
 * anti-hampa — penjaga yang tidak membaca file akan lolos secara hampa.
 */

const modules = import.meta.glob('../../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>

const SANITIZERS = 'ilikeTerm|sanitizeFilterTerm|sanitizeScanCode'

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
}

/** Nama variabel yang nilainya berasal dari sanitizer mana pun di file ini. */
function safeVariables(code: string): Set<string> {
  const safe = new Set<string>()
  for (const m of code.matchAll(
    new RegExp(`\\b(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)\\s*=\\s*(?:${SANITIZERS})\\s*\\(`, 'g'),
  )) {
    safe.add(m[1])
  }
  // Parameter callback dari array literal tetap, mis.
  // `['name', 'nisn'].map((col) => `${col}.is.null`)`. Semua elemennya string
  // konstanta, jadi nilainya tidak bisa dipengaruhi pengguna.
  for (const m of code.matchAll(
    /\[\s*(?:'[^'\n]*'\s*,\s*)*'[^'\n]*'\s*,?\s*\]\s*\.\s*map\s*\(\s*\(\s*([A-Za-z_$][\w$]*)\s*\)/g,
  )) {
    safe.add(m[1])
  }
  return safe
}

/** Apakah literal ini berisi ekspresi filter PostgREST (`kolom.operator.nilai`)? */
function looksLikeFilter(body: string): boolean {
  return /\.\s*(?:ilike|like|eq|neq|gt|gte|lt|lte|is|in|cs|cd|fts|plfts)\./i.test(body)
}

/**
 * Interpolasi `${variabel}` di dalam literal filter yang variabelnya tidak
 * berasal dari sanitizer. Mengembalikan potongan pola.
 */
function unsanitizedFilterUses(source: string): string[] {
  const code = stripComments(source)
  const safe = safeVariables(code)
  const hits: string[] = []
  for (const m of code.matchAll(/`((?:\\.|[^`\\])*)`/g)) {
    const body = m[1]
    if (!looksLikeFilter(body)) continue
    for (const v of body.matchAll(/\$\{\s*([A-Za-z_$][\w$]*)\s*\}/g)) {
      if (!safe.has(v[1])) hits.push(v[0])
    }
  }
  return hits
}

describe('filter PostgREST memakai nilai tersanitasi', () => {
  it('penjaga benar-benar membaca berkas (anti-hampa)', () => {
    expect(Object.keys(modules).length).toBeGreaterThan(200)
  })

  it('tidak ada interpolasi mentah ke literal filter di src', () => {
    const offenders: string[] = []
    for (const [path, source] of Object.entries(modules)) {
      if (path.includes('.test.')) continue
      const hits = unsanitizedFilterUses(source)
      if (hits.length) offenders.push(`${path}: ${[...new Set(hits)].join(', ')}`)
    }
    expect(offenders).toEqual([])
  })

  it('helper penjaga benar-benar menangkap pelanggaran', () => {
    // Bentuk salah yang harus tertangkap.
    expect(
      unsanitizedFilterUses('const term = `%${search}%`\nquery.or(`name.ilike.${term}`)'),
    ).toHaveLength(1)
    expect(unsanitizedFilterUses('query.or(`name.ilike.%${search}%`)')).toHaveLength(1)
    // Operator selain ilike juga harus tertangkap (celah versi lama).
    expect(unsanitizedFilterUses('query.or(`name.eq.${userInput}`)')).toHaveLength(1)
    expect(unsanitizedFilterUses('query.or(`id.in.(${ids})`)')).toHaveLength(1)

    // Bentuk yang sudah benar tidak boleh dilaporkan.
    expect(
      unsanitizedFilterUses('const searchTerm = ilikeTerm(search)\nquery.or(`name.ilike.${searchTerm}`)'),
    ).toHaveLength(0)
    expect(
      unsanitizedFilterUses('const value = sanitizeScanCode(code)\nquery.or(`nis.ilike.${value}`)'),
    ).toHaveLength(0)
    // Komentar tidak boleh dianggap pelanggaran.
    expect(unsanitizedFilterUses('// name.ilike.${search}% di komentar')).toHaveLength(0)
    // Literal yang bukan filter tidak diperiksa.
    expect(unsanitizedFilterUses('console.log(`${search} sesuatu`)')).toHaveLength(0)
    // Nama kolom dari array literal tetap bukan input pengguna.
    expect(
      unsanitizedFilterUses("['name', 'nisn'].map((col) => `${col}.is.null`).join(',')"),
    ).toHaveLength(0)
    // Tetapi nama kolom yang datang dari variabel luar tetap ditolak.
    expect(unsanitizedFilterUses('const col = req.query.col\n`${col}.is.null`')).toHaveLength(1)
  })
})
