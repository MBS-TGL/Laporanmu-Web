// @vitest-environment node
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { CardModalSource } from './__source'

/**
 * Kelas CSS vs markup: kartu pertama kali tampil jelek karena komponen memakai
 * `student-card-head` sementara CSS mendefinisikan `student-id-card-head`.
 * Tidak ada yang gagal — head hanya kehilangan gaya, judul terlipat ke baris
 * kedua, dan barcode meluber. Tes ini memastikan setiap kelas `student-*`
 * yang dipakai komponen kartu punya definisi di index.css.
 *
 * CSS dibaca lewat `fs`, bukan `import ... ?raw`: Vite mengembalikan modul
 * kosong untuk `.css`, sehingga penjaga lolos/gagal tanpa membaca apa pun.
 */
const css = readFileSync(fileURLToPath(new URL('../../../index.css', import.meta.url)), 'utf8')

/** Ambil nama kelas dari markup sumber komponen. */
function classesIn(source: string): string[] {
  const names = new Set<string>()
  for (const match of source.matchAll(/className="([^"]+)"/g)) {
    for (const cls of match[1].split(/\s+/)) {
      if (cls.startsWith('student-')) names.add(cls)
    }
  }
  return [...names]
}

function definedInCss(source: string, cls: string): boolean {
  return source.includes(`.${cls}`)
}

describe('kelas CSS kartu santri', () => {
  for (const component of CardModalSource) {
    describe(component.name, () => {
      for (const cls of classesIn(component.source)) {
        it(`${cls} didefinisikan di index.css`, () => {
          expect(definedInCss(css, cls)).toBe(true)
        })
      }
    })
  }

  it('penjaga benar-benar menangkap kelas yang tidak ada di CSS', () => {
    expect(definedInCss(css, 'student-card-head')).toBe(true)
    expect(definedInCss(css, 'student-card-head-typo')).toBe(false)
    // Kelas lama tidak boleh kembali tanpa definisi pasangan.
    expect(definedInCss(css, 'student-id-card-head')).toBe(false)
  })
})
