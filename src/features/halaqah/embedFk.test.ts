import { describe, expect, it } from 'vitest'
import apiSource from './api.ts?raw'

/**
 * Regresi PGRST201: `students` punya TIGA relasi ke `classes`
 * (`class_id`, `last_class_id`, `previous_class_id`). Embed `classes(...)`
 * tanpa nama FK ditolak PostgREST, dan seluruh roster gagal dimuat sehingga
 * tab Penilaian hanya menampilkan "Gagal memuat data penilaian".
 *
 * Test ini membaca sumber apa adanya karena bug-nya ada di string query, bukan
 * di perilaku fungsi yang bisa dipanggil dengan data palsu.
 */

/** Buang komentar agar penjaga tidak menuduh dokumentasi sebagai pelanggaran. */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
}

/** Embed `classes(...)` yang tidak didahului nama FK. */
function bareClassEmbeds(source: string): number[] {
  const code = stripComments(source)
  const hits: number[] = []
  for (const match of code.matchAll(/\bclasses\(/g)) {
    const start = match.index ?? 0
    const before = code.slice(Math.max(0, start - 40), start)
    if (!before.includes('classes!')) hits.push(start)
  }
  return hits
}

describe('embed kelas di query halaqah', () => {
  it('tidak memakai embed `classes(...)` tanpa nama FK', () => {
    expect(bareClassEmbeds(apiSource)).toHaveLength(0)
  })

  it('roster memakai FK students_class_id_fkey', () => {
    expect(apiSource).toContain('classes!students_class_id_fkey(name)')
  })

  it('helper penjaga benar-benar menangkap pelanggaran', () => {
    // Agar test di atas tidak lolos hanya karena regex-nya tidak pernah cocok.
    expect(bareClassEmbeds("select('*, classes(name)')")).toHaveLength(1)
    expect(bareClassEmbeds("select('*, classes!students_class_id_fkey(name)')")).toHaveLength(0)
    expect(bareClassEmbeds("// classes(name) di komentar\n'*'")).toHaveLength(0)
  })
})
