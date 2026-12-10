// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Penjaga nomor migrasi kembar.
 *
 * Supabase melacak migrasi ter-apply berdasarkan NAMA FILE dan menjalankannya
 * urut leksikografis. Dua file bernomor sama tetap jalan, tetapi:
 *   - urutan antar keduanya tidak mencerminkan niat penulis;
 *   - sulit diaudit ("0128 yang mana?");
 *   - mudah salah saat menulis migrasi berikutnya.
 *
 * Terjadi nyata di repo ini: dua sesi menulis migrasi bersamaan sehingga
 * `0128_dashboard_stats` bertabrakan dengan `0128_sync_function_bodies`, dan
 * `0129_insights_overview` dengan `0129_rename_leftover_constraints`. Yang
 * belakangan dipindah ke 0134/0135.
 *
 * Dibaca lewat `node:fs`, bukan `import.meta.glob`: glob dengan pola di luar
 * folder `src` mengembalikan daftar KOSONG, dan test menjadi lulus hampa.
 * Karena itu ada asersi "benar-benar membaca file".
 */

const DIR = join(process.cwd(), 'supabase', 'migrations')

/** Pasangan nomor yang memang disengaja: nomor -> alasan. */
const INTENTIONAL: Record<string, string> = {
  '0121': '0121_qr_search_path_regression + 0121_rbac_rollback (migrasi + skrip rollback)',
}

function activeMigrations(): string[] {
  return readdirSync(DIR).filter((name) => name.endsWith('.sql'))
}

function numbersByPrefix(): Map<string, string[]> {
  const map = new Map<string, string[]>()
  for (const name of activeMigrations()) {
    const m = /^(\d{4})_/.exec(name)
    if (!m) continue
    const list = map.get(m[1]) ?? []
    list.push(name)
    map.set(m[1], list)
  }
  return map
}

describe('penomoran migrasi', () => {
  it('benar-benar membaca folder migrasi', () => {
    // Anti-hampa: kalau direktori salah, semua asersi di bawah akan lolos
    // tanpa memeriksa apa pun.
    // Catatan: yang diperiksa hanya folder AKTIF. Riwayat di `_archive/`
    // berisi ~125 file dan memang boleh bernomor sama dengan yang aktif.
    const count = activeMigrations().length
    expect(count).toBeGreaterThan(10)
    expect(count).toBeLessThan(100)
  })

  it('tidak ada nomor ganda di folder migrasi aktif', () => {
    const dupes: string[] = []
    for (const [num, names] of numbersByPrefix()) {
      if (names.length < 2) continue
      if (INTENTIONAL[num]) continue
      dupes.push(`${num}: ${names.join(' + ')}`)
    }
    expect(dupes).toEqual([])
  })

  it('pengecualian 0121 memang masih dua file (bukan alasan basi)', () => {
    // Kalau salah satu dihapus/di-rename, entri pengecualian harus ikut dibuang
    // agar tidak menutupi kolisi baru di nomor yang sama.
    const names = numbersByPrefix().get('0121') ?? []
    expect(names.length).toBe(2)
  })

  it('semua file migrasi aktif memakai prefiks 4 digit', () => {
    const bad = activeMigrations().filter((name) => !/^\d{4}_[\w-]+\.sql$/.test(name))
    expect(bad).toEqual([])
  })
})
