// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { localDateOnly, utcDateOnly } from './utils/dateOnly'

/**
 * Penjaga: `toISOString().slice(0, 10)` TIDAK BOLEH dipakai untuk kolom `date`.
 *
 * `toISOString()` selalu UTC. Di WIB (UTC+7) pukul 00:00–06:59 lokal masih
 * tanggal kemarin di UTC, jadi tanggal yang tersimpan meleset satu hari:
 * pengembalian buku tercatat lebih awal (denda ikut salah), akun simpanan
 * yang ditutup pagi tercatat kemarin, dan batas akhir bulan jatuh di tanggal
 * 30 untuk bulan 31 hari.
 *
 * Bug nyata yang ditangkap:
 *   - `shared/hooks/useNotifications.ts` — `new Date(y, m, 0)` (tengah malam
 *     lokal hari terakhir bulan) lalu di-slice UTC -> tanggal 30 untuk bulan
 *     31 hari;
 *   - `library/api.ts` — `returned_at` buku memakai tanggal UTC;
 *   - `savings/api.ts` — `closed_at` akun memakai tanggal UTC;
 *   - `insights/api.ts` — kunci grafik 14 hari bergeser satu hari dari
 *     `reported_at` yang tersimpan sebagai tanggal lokal.
 *
 * Satu-satunya pengecualian adalah `utils/dateOnly.ts` sendiri, yang memang
 * mendefinisikan `utcDateOnly()` untuk aritmetika berbasis UTC.
 */

const ROOT = process.cwd()
const ALLOWED = new Set(['src/shared/utils/dateOnly.ts'])

const BAD = /toISOString\(\)\s*\.\s*(?:slice\s*\(\s*0\s*,\s*10\s*\)|split\s*\(\s*['"]T['"]\s*\)\s*\[\s*0\s*\])/

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(ts|tsx)$/.test(p) && !/\.test\./.test(p)) out.push(p)
  }
  return out
}

describe('tanggal lokal, bukan UTC', () => {
  it('localDateOnly memakai tanggal lokal, bukan UTC', () => {
    // Dibangun sebagai tengah malam LOKAL tanggal 1. Kalau helper memakai UTC,
    // di WIB hasilnya akan "…-kemarin".
    expect(localDateOnly(new Date(2026, 0, 1, 0, 0, 0))).toBe('2026-01-01')
    expect(localDateOnly(new Date(2026, 11, 31, 23, 59, 59))).toBe('2026-12-31')
    // Hari terakhir bulan: 31 hari, bukan 30.
    expect(localDateOnly(new Date(2026, 11, 0))).toBe('2026-11-30')
    expect(localDateOnly(new Date(2026, 0, 0))).toBe('2025-12-31')
  })

  it('utcDateOnly tetap UTC dan tidak dipakai untuk kolom date', () => {
    expect(utcDateOnly(new Date(Date.UTC(2026, 0, 1)))).toBe('2026-01-01')
  })

  it('tidak ada toISOString().slice(0,10) di src', () => {
    const offenders: string[] = []
    for (const file of walk(join(ROOT, 'src'))) {
      const rel = file.slice(ROOT.length + 1).split(/[\\/]/).join('/')
      if (ALLOWED.has(rel)) continue
      const src = readFileSync(file, 'utf8')
      const hits = [...src.matchAll(new RegExp(BAD, 'g'))]
      if (hits.length > 0) offenders.push(`${rel} (${hits.length})`)
    }
    expect(offenders).toEqual([])
  })
})
