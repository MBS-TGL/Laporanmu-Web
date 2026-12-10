// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Penjaga kontrak arsip (docs/ARCHIVE.md) untuk tabel era 0100+.
 *
 * Setiap tabel yang punya `academic_year_id` wajib:
 *   1. punya trigger yang menjaga tahun (butir 4: tahun terkunci = read-only),
 *   2. punya index yang memuat `academic_year_id` (checklist butir 4).
 *
 * Kenapa ini penting: tanpa trigger, mengunci tahun ajaran tidak membekukan
 * datanya. Untuk tabel yang ikut tercetak di rapor, cetak ulang arsip bisa
 * berbeda dari yang difinalkan (butir 7). Itu baru ketahuan setahun kemudian.
 *
 * Deteksi trigger sengaja tidak hanya mencari teks `guard_year`, karena repo
 * juga memakai penjaga kustom (`sync_halaqah_item_year`) yang memanggil
 * `assert_year_writable`. Pola yang sama seperti 0107 harus dianggap sah.
 *
 * Cakupan dibatasi ke migrasi 0100+ (era multi-entity/arsip). Pelanggaran era
 * sebelumnya tercatat di `0139_archive_guard_gaps.sql` sebagai keputusan yang
 * menunggu pemilik, bukan diabaikan diam-diam.
 */

const ROOT = process.cwd()
const MIGRATIONS = join(ROOT, 'supabase', 'migrations')

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (p.endsWith('.sql')) out.push(p)
  }
  return out
}

/** Ambil isi kurung seimbang mulai dari posisi '(' . */
function parenBody(src: string, openIdx: number): string {
  let depth = 0
  for (let i = openIdx; i < src.length; i++) {
    if (src[i] === '(') depth++
    else if (src[i] === ')') {
      depth--
      if (depth === 0) return src.slice(openIdx + 1, i)
    }
  }
  return ''
}

export interface ArchiveTable {
  name: string
  createdIn: string
  hasYear: boolean
  guarded: boolean
  indexed: boolean
}

export function auditArchive(): ArchiveTable[] {
  const files = walk(MIGRATIONS).sort()
  const tables = new Map<string, { createdIn: string; hasYear: boolean }>()
  const guarded = new Set<string>()
  const indexed = new Set<string>()
  const yearGuardFns = new Set<string>()

  for (const file of files) {
    const src = readFileSync(file, 'utf8')
    for (const m of src.matchAll(
      /create\s+or\s+replace\s+function\s+(?:public\.)?(\w+)\s*\([\s\S]*?\bas\s+\$\$([\s\S]*?)\$\$/gi,
    )) {
      if (/assert_year_writable/i.test(m[2])) yearGuardFns.add(m[1])
    }
  }

  for (const file of files) {
    const src = readFileSync(file, 'utf8')
    const base = file.slice(MIGRATIONS.length + 1).split(/[\\/]/).join('/')

    for (const m of src.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?(\w+)\s*\(/gi)) {
      const body = parenBody(src, m.index + m[0].length - 1)
      const prev = tables.get(m[1]) ?? { createdIn: base, hasYear: false }
      tables.set(m[1], { ...prev, hasYear: prev.hasYear || /^\s*academic_year_id\s/m.test(body) })
    }

    for (const m of src.matchAll(/alter\s+table\s+(?:if\s+exists\s+)?(?:public\.)?(\w+)([\s\S]*?);/gi)) {
      const t = tables.get(m[1])
      if (t && /add\s+column\s+(?:if\s+not\s+exists\s+)?academic_year_id/i.test(m[2])) t.hasYear = true
    }

    for (const m of src.matchAll(/create\s+trigger\b/gi)) {
      const end = src.indexOf(';', m.index)
      if (end === -1) continue
      const stmt = src.slice(m.index, end)
      const on = /\bon\s+(?:public\.)?(\w+)/i.exec(stmt)
      if (!on) continue
      const fn = /\bexecute\s+function\s+(?:public\.)?(\w+)/i.exec(stmt)
      if (/guard_year/.test(stmt) || (fn ? yearGuardFns.has(fn[1]) : false)) guarded.add(on[1])
    }

    // Loop dinamis: pasangan ['tabel', 'kolom_tanggal']
    for (const m of src.matchAll(/\[\s*'(\w+)'\s*,\s*'(\w+)'\s*\]/g)) guarded.add(m[1])

    // Loop dinamis: array['tabel', ...] di blok DO yang memakai guard_year
    for (const doBlock of src.matchAll(/do\s+\$\$([\s\S]*?)\$\$/gi)) {
      if (!/guard_year/.test(doBlock[1])) continue
      for (const arr of doBlock[1].matchAll(/array\s*\[([^\]]*)\]/gi)) {
        for (const nm of arr[1].matchAll(/'(\w+)'/g)) guarded.add(nm[1])
      }
    }

    for (const m of src.matchAll(/create\s+(?:unique\s+)?index[^;]*?on\s+(?:public\.)?(\w+)\s*\(([^)]*)\)/gi)) {
      if (/academic_year_id/i.test(m[2])) indexed.add(m[1])
    }
  }

  return [...tables.entries()]
    .map(([name, t]) => ({
      name,
      createdIn: t.createdIn,
      hasYear: t.hasYear,
      guarded: guarded.has(name),
      indexed: indexed.has(name),
    }))
}

const isModern = (row: ArchiveTable) => {
  const m = /(\d{4})_/.exec(row.createdIn)
  return m !== null && Number(m[1]) >= 100
}

describe('kontrak arsip tabel 0100+', () => {
  const rows = auditArchive()
  const modernWithYear = rows.filter((r) => isModern(r) && r.hasYear)

  it('benar-benar menemukan tabel bertahun (anti-hampa)', () => {
    expect(modernWithYear.length).toBeGreaterThan(15)
  })

  it('deteksi trigger tidak naif: penjaga kustom 0107 dikenali', () => {
    const items = rows.find((r) => r.name === 'halaqah_assessment_items')
    expect(items?.guarded).toBe(true)
  })

  it('setiap tabel bertahun punya penjaga tahun', () => {
    expect(modernWithYear.filter((r) => !r.guarded).map((r) => `${r.name} (${r.createdIn})`)).toEqual([])
  })

  it('setiap tabel bertahun punya index tahun', () => {
    expect(modernWithYear.filter((r) => !r.indexed).map((r) => `${r.name} (${r.createdIn})`)).toEqual([])
  })
})
