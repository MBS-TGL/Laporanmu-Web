// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Penjaga: tabel yang punya `deleted_at` TIDAK BOLEH dihapus dengan `.delete()`.
 *
 * `shared/api/crud.ts` menyatakan aturannya: "Seluruh tabel operasional
 * aplikasi memakai kolom ini — JANGAN hard delete", dan hard delete hanya
 * sah untuk baris yang SUDAH di-soft delete di halaman Arsip (lewat
 * hardDelete/hardDeleteMany yang digerbangi `canDelete`).
 *
 * Bug nyata yang ditangkap: `deleteTahfidz` menghapus `tahfidz_records`
 * secara permanen, padahal tabel itu punya `deleted_at` dan seluruh pembacaan
 * halaqah memfilter `deleted_at is null`. Catatan setoran adalah riwayat
 * capaian santri yang dipakai saat rapor dicetak ulang.
 *
 * Peta `tabel -> kolom` dibangun dari seluruh migrasi (termasuk `_archive/`),
 * jadi daftar ini mengikuti skema, bukan hafalan.
 */

function walk(dir: string, filter: (p: string) => boolean, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, filter, out)
    else if (filter(p)) out.push(p)
  }
  return out
}

const ROOT = process.cwd()

function buildSchema(): Map<string, Set<string>> {
  const schema = new Map<string, Set<string>>()
  const ensure = (t: string) => {
    if (!schema.has(t)) schema.set(t, new Set())
    return schema.get(t)!
  }
  for (const file of walk(join(ROOT, 'supabase', 'migrations'), (p) => p.endsWith('.sql'))) {
    const src = readFileSync(file, 'utf8')
    for (const m of src.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?(\w+)\s*\(/gi)) {
      let depth = 1
      let i = m.index! + m[0].length
      const start = i
      for (; i < src.length; i++) {
        if (src[i] === '(') depth++
        else if (src[i] === ')') {
          depth--
          if (depth === 0) break
        }
      }
      const cols = ensure(m[1])
      for (const line of src.slice(start, i).split('\n')) {
        const t = line.trim()
        if (!t || t.startsWith('--')) continue
        if (/^(constraint|primary\s+key|unique|foreign\s+key|check|exclude)\b/i.test(t)) continue
        const cm = /^"?([a-z_][a-z0-9_]*)"?\s+/i.exec(t)
        if (cm) cols.add(cm[1])
      }
    }
    for (const m of src.matchAll(/alter\s+table\s+(?:if\s+exists\s+)?(?:public\.)?(\w+)([\s\S]*?);/gi)) {
      const cols = ensure(m[1])
      for (const a of m[2].matchAll(/add\s+(?:column\s+)?(?:if\s+not\s+exists\s+)?"?([a-z_][a-z0-9_]*)"?/gi)) {
        if (!['constraint', 'foreign', 'primary', 'unique', 'check'].includes(a[1].toLowerCase())) cols.add(a[1])
      }
    }
  }
  return schema
}

/** Berkas yang memang berhak hard delete: helper crud + halaman Arsip. */
const ALLOWED_FILES = [
  join('shared', 'api', 'crud.ts'),
]

interface Hit {
  table: string
  where: string
}

function hardDeletesOnSoftTables(schema: Map<string, Set<string>>): Hit[] {
  const hits: Hit[] = []
  const files = walk(join(ROOT, 'src'), (p) => /\.(ts|tsx)$/.test(p) && !/\.test\./.test(p))
  for (const file of files) {
    const rel = file.slice(ROOT.length + 1)
    if (ALLOWED_FILES.some((allowed) => rel.endsWith(allowed))) continue
    const src = readFileSync(file, 'utf8')
    for (const m of src.matchAll(/\.from\(\s*['"](\w+)['"]\s*\)/g)) {
      const table = m[1]
      const window = src.slice(m.index, m.index + 300)
      if (!/\.delete\(\)/.test(window)) continue
      const cols = schema.get(table)
      if (!cols || !cols.has('deleted_at')) continue
      const line = src.slice(0, m.index).split('\n').length
      hits.push({ table, where: `${rel.split('\\').join('/')}:${line}` })
    }
  }
  return hits
}

describe('soft delete pada tabel operasional', () => {
  const schema = buildSchema()

  it('peta skema benar-benar terbangun', () => {
    // Anti-hampa: tanpa asersi ini, kegagalan membaca migrasi membuat semua
    // pemeriksaan di bawah lolos tanpa memeriksa apa pun.
    expect(schema.size).toBeGreaterThan(100)
    expect(schema.get('tahfidz_records')?.has('deleted_at')).toBe(true)
  })

  it('tidak ada hard delete pada tabel yang punya deleted_at', () => {
    expect(hardDeletesOnSoftTables(schema)).toEqual([])
  })
})
