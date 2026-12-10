import { describe, expect, it } from 'vitest'

/**
 * Penjaga repo-wide: embed `classes(...)` di dalam embed `students(...)`
 * WAJIB memakai nama FK.
 *
 * Sebabnya konkret: `students` punya TIGA relasi ke `classes` (class_id,
 * last_class_id, previous_class_id). PostgREST menolak embed yang ambigu
 * dengan PGRST201 "more than one relationship was found", dan SELURUH query
 * gagal — bukan hanya kolomnya yang kosong.
 *
 * Bug nyata yang ditangkap penjaga ini: `students/scholarship.ts` memakai
 * `student:students(id, name, classes(name))`, sehingga tab Beasiswa gagal
 * dimuat total.
 *
 * Penjaga `halaqah/embedFk.test.ts` hanya memeriksa satu file. Yang ini
 * memindai SELURUH `src/` supaya kelas bug yang sama tidak muncul lagi di
 * tempat lain.
 */

const modules = import.meta.glob('../../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
}

/**
 * Cari string literal yang memuat `students(` lalu periksa apakah di dalamnya
 * ada `classes(` tanpa nama FK. String literal dikenali dari kutip tunggal
 * atau backtick; cukup untuk pola `select('...')` di proyek ini.
 */
function ambiguousStudentClassEmbeds(source: string): { file?: string; snippet: string }[] {
  const code = stripComments(source)
  const out: { snippet: string }[] = []
  for (const m of code.matchAll(/(['"`])((?:\\.|(?!\1)[\s\S])*?)\1/g)) {
    const body = m[2]
    if (!/\bstudents(?:![\w]+)?\(/.test(body)) continue
    for (const c of body.matchAll(/\bclasses\(/g)) {
      const start = c.index ?? 0
      const before = body.slice(Math.max(0, start - 12), start)
      if (!before.includes('classes!')) {
        out.push({ snippet: body.slice(Math.max(0, start - 60), start + 40) })
      }
    }
  }
  return out
}

describe('embed classes di dalam students wajib memakai nama FK', () => {
  it('tidak ada satu pun file src yang melanggar', () => {
    const offenders: string[] = []
    for (const [path, source] of Object.entries(modules)) {
      // Test ini sendiri memuat contoh pelanggaran di komentar; komentar
      // sudah dibuang oleh stripComments, tetapi file test dilewati agar aman.
      if (path.includes('.test.')) continue
      for (const hit of ambiguousStudentClassEmbeds(source)) {
        offenders.push(`${path}: ...${hit.snippet.replace(/\s+/g, ' ')}...`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('helper penjaga benar-benar menangkap pelanggaran', () => {
    // Agar test di atas tidak lolos hanya karena regex-nya tidak pernah cocok.
    expect(
      ambiguousStudentClassEmbeds(`select('id, student:students(id, classes(name))')`),
    ).toHaveLength(1)
    expect(
      ambiguousStudentClassEmbeds(
        `select('id, student:students(id, classes!students_class_id_fkey(name))')`,
      ),
    ).toHaveLength(0)
    // `classes(...)` dari induk lain (satu FK) bukan pelanggaran.
    expect(ambiguousStudentClassEmbeds(`select('id, classes(name)')`)).toHaveLength(0)
  })
})
