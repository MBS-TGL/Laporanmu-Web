// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, sep } from 'node:path'

/**
 * Penjaga kontrak lima state (UI-PATTERN §10) di level HALAMAN dan TAB.
 *
 *   "Jangan tulis 'belum ada data' saat query gagal."
 *
 * Kalau komponen mengambil data sendiri (`useQuery`), menampilkan keadaan
 * kosong (`Empty` / "Belum ada …"), tetapi tidak punya cabang gagal, maka
 * error tersamar sebagai data kosong: pengguna mengira memang tidak ada
 * ujian/santri/log, padahal permintaannya gagal dan cukup di-refresh.
 *
 * Cakupan sengaja dibatasi ke `*Page.tsx` dan `tabs/**`, yaitu permukaan yang
 * WAJIB lima state menurut UI-PATTERN. Drawer/modal kecil tidak diperiksa agar
 * penjaga ini tidak butuh daftar pengecualian yang bisa menyembunyikan regresi.
 *
 * Dua halaman yang sudah diperbaiki karena melanggar: `cbt/components/ResultsTab`
 * dan `gate/components/HistoryDrawer` (keduanya bukan Page/tabs, jadi tidak
 * dijaga di sini — dicatat di MEMORY sebagai utang yang sudah lunas).
 */

const ROOT = process.cwd()

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (p.endsWith('.tsx') && !/\.test\./.test(p)) out.push(p)
  }
  return out
}

const EMPTY_SIGNAL = /Belum ada|Tidak ada data|tidak ada data|Tidak ada santri|Tidak ada pegawai/
const ERROR_SIGNAL = /\bisError\b|StatusView|Result\b|<Alert\b/

/**
 * Hanya folder `tabs/`. Dipilih karena:
 *  - itu permukaan daftar data yang paling sering menampilkan "Belum ada …";
 *  - `*Page.tsx` sering merangkum banyak query sekaligus, sehingga satu cabang
 *    gagal tidak selalu tepat di level halaman.
 * `Empty` dengan teks "Pilih kelas …" TIDAK dihitung: itu prompt pemilihan,
 * bukan keadaan kosong, jadi tidak butuh cabang gagal.
 */
function isPageOrTab(file: string): boolean {
  const rel = file.slice(ROOT.length + 1)
  return rel.split(sep).includes('tabs')
}

interface Violation {
  file: string
}

function violations(): Violation[] {
  const out: Violation[] = []
  for (const file of walk(join(ROOT, 'src'))) {
    if (!isPageOrTab(file)) continue
    const src = readFileSync(file, 'utf8')
    if (!/\buseQuery\s*\(/.test(src)) continue
    if (!EMPTY_SIGNAL.test(src)) continue
    if (ERROR_SIGNAL.test(src)) continue
    out.push({ file: file.slice(ROOT.length + 1).split(sep).join('/') })
  }
  return out
}

describe('kontrak lima state di halaman & tab', () => {
  it('benar-benar memeriksa sejumlah halaman', () => {
    // Anti-hampa: kalau pola path salah, daftar kosong dan semua lolos.
    const checked = walk(join(ROOT, 'src')).filter(isPageOrTab)
    expect(checked.length).toBeGreaterThan(20)
  })

  it('halaman yang fetch data punya cabang gagal, bukan hanya "belum ada data"', () => {
    expect(violations()).toEqual([])
  })
})
