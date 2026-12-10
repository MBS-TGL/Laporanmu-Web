// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Penjaga `supabase/database.sql` supaya tidak lagi dipakai sebagai acuan.
 *
 * Kenyataan yang melatarbelakangi: file itu dump lama — 94 tabel, sementara
 * migrasi berisi 147, dan tidak memuat policy/function/trigger sama sekali.
 * Migrasi `0124` yang ditulis berdasarkan file ini gagal pada percobaan
 * pertama (`column "deleted_at" does not exist`) karena kolom hasil migrasi
 * lanjutan memang tidak ada di sana.
 *
 * Yang dijaga:
 *   1. Banner peringatan tidak dihapus orang.
 *   2. Banner tidak berbohong: file ini memang masih tertinggal. Kalau suatu
 *      hari snapshot diregenerasi sampai lengkap, test ini gagal dan memaksa
 *      banner diperbarui atau dibuang — bukan dibiarkan usang.
 */

const ROOT = process.cwd()
const snapshotPath = join(ROOT, 'supabase', 'database.sql')
const migrationsDir = join(ROOT, 'supabase', 'migrations')

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (p.endsWith('.sql')) out.push(p)
  }
  return out
}

function snapshotSource(): string {
  return readFileSync(snapshotPath, 'utf8')
}

function snapshotTableCount(src: string): number {
  return [...src.matchAll(/^CREATE TABLE /gm)].length
}

function migrationTableNames(): Set<string> {
  const names = new Set<string>()
  for (const file of walk(migrationsDir)) {
    const src = readFileSync(file, 'utf8')
    for (const m of src.matchAll(
      /^\s*create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?(\w+)/gim,
    )) {
      names.add(m[1].toLowerCase())
    }
  }
  return names
}

describe('supabase/database.sql bukan sumber kebenaran skema', () => {
  const src = snapshotSource()
  const snapshotTables = snapshotTableCount(src)
  const migrationTables = migrationTableNames()

  it('banner peringatan ada di kepala berkas', () => {
    const head = src.split('\n').slice(0, 24).join('\n')
    expect(head).toContain('JANGAN DIPAKAI SEBAGAI ACUAN MIGRASI')
    expect(head).toContain('supabase/migrations/')
    expect(head).toContain('scripts/audit-migrations.mjs')
  })

  it('banner masih jujur: snapshot memang tertinggal dari migrasi', () => {
    // Anti-hampa: kalau pembacaan migrasi gagal, dua angka ini bisa sama-sama 0.
    expect(migrationTables.size).toBeGreaterThan(100)
    expect(snapshotTables).toBeGreaterThan(50)
    // Selama snapshot masih kurang lengkap, banner wajib tetap ada.
    expect(snapshotTables).toBeLessThan(migrationTables.size)
  })
})
