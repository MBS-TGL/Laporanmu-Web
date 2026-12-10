// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Ratchet: `.mutate()` yang memberi `onSuccess` TETAPI tidak memberi `onError`.
 *
 * Ini bukan heuristik "tidak ada onError" — aturan itu terlalu luas dan
 * menghasilkan banyak positif palsu (kode yang menangani lewat `try/catch`,
 * rantai `.catch()`, atau merender `mutation.error` seperti LoginPage).
 * Yang ditangkap di sini spesifik: penulis JELAS menangani hasil sukses, lalu
 * lupa menangani kegagalan. Akibatnya aksi gagal tanpa pesan apa pun —
 * modal tetap terbuka, pengguna mengira tombolnya tidak bekerja, lalu menekan
 * Simpan berulang.
 *
 * Bug nyata yang ditangkap: `grades/components/AssessmentModal.tsx` menyimpan
 * penilaian hanya dengan `onSuccess: onClose`, sehingga guru tidak pernah tahu
 * nilainya gagal tersimpan.
 *
 * `BASELINE` adalah utang yang sudah terverifikasi ada, bukan positif palsu.
 * Angkanya hanya boleh TURUN. Menambah pelanggaran baru di file mana pun
 * membuat test ini gagal.
 */

const ROOT = process.cwd()

const BASELINE: Record<string, number> = {
  'src/features/admin/tabs/AutomationTab.tsx': 1,
  'src/features/attendance/machines/MachineModal.tsx': 2,
  'src/features/counseling/CounselingPage.tsx': 1,
  'src/features/curriculum/components/DocsTab.tsx': 1,
  'src/features/curriculum/components/MaterialsTab.tsx': 2,
  'src/features/curriculum/components/SupervisionsTab.tsx': 1,
  'src/features/employees/tabs/DocumentsTab.tsx': 1,
  'src/features/employees/tabs/LeavesTab.tsx': 3,
  'src/features/extras/components/KaihInputTab.tsx': 1,
  'src/features/extras/TahfidzTargetsTab.tsx': 1,
  'src/features/finance/components/RkasTab.tsx': 2,
  'src/features/helpdesk/HelpdeskPage.tsx': 2,
  'src/features/inventory/components/TicketsTab.tsx': 2,
  'src/features/schedules/components/SubstitutionModal.tsx': 1,
  'src/features/schedules/tabs/CalendarTab.tsx': 2,
  'src/features/students/components/DetailAchievementsTab.tsx': 1,
  'src/features/students/components/DetailCareJournalTab.tsx': 1,
  'src/features/students/tabs/AchievementTab.tsx': 1,
  'src/features/students/tabs/ScholarshipTab.tsx': 2,
  'src/features/suspension/DetailDrawer.tsx': 1,
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(ts|tsx)$/.test(p) && !/\.test\./.test(p)) out.push(p)
  }
  return out
}

function matchingParen(src: string, openIdx: number): number {
  let depth = 0
  for (let i = openIdx; i < src.length; i++) {
    if (src[i] === '(') depth++
    else if (src[i] === ')') {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

/** Hitung pelanggaran dalam satu sumber. */
export function countMissingOnError(src: string): number {
  let count = 0
  for (const m of src.matchAll(/\.\s*(?:mutate|mutateAsync)\s*\(/g)) {
    const start = m.index + m[0].length - 1
    const end = matchingParen(src, start)
    if (end === -1) continue
    const args = src.slice(start, end + 1)
    if (!/\bonSuccess\b/.test(args)) continue
    if (/\bonError\b/.test(args)) continue
    count++
  }
  return count
}

function scan(): { totalCalls: number; byFile: Record<string, number> } {
  const byFile: Record<string, number> = {}
  let totalCalls = 0
  for (const file of walk(join(ROOT, 'src'))) {
    const src = readFileSync(file, 'utf8')
    if (!/\.mutate(?:Async)?\s*\(/.test(src)) continue
    totalCalls += [...src.matchAll(/\.\s*(?:mutate|mutateAsync)\s*\(/g)].length
    const n = countMissingOnError(src)
    if (n > 0) byFile[file.slice(ROOT.length + 1).split(/[\\/]/).join('/')] = n
  }
  return { totalCalls, byFile }
}

describe('mutasi yang menangani sukses tetapi lupa menangani gagal', () => {
  const { totalCalls, byFile } = scan()

  it('benar-benar memindai pemanggilan mutasi', () => {
    expect(totalCalls).toBeGreaterThan(300)
  })

  it('detektornya menangkap pola dan mengabaikan yang sah', () => {
    expect(countMissingOnError(`x.mutate(v, { onSuccess: () => close() })`)).toBe(1)
    expect(countMissingOnError(`x.mutate(v, { onSuccess: () => close(), onError: show })`)).toBe(0)
    // tanpa callback sama sekali: bukan target ratchet ini (bisa ditangani
    // lewat try/catch, .catch(), atau render mutation.error)
    expect(countMissingOnError(`x.mutate(v)`)).toBe(0)
    // onError diberikan lewat shorthand variabel
    expect(countMissingOnError(`x.mutate(v, { onSuccess, onError })`)).toBe(0)
  })

  it('tidak ada file yang melampaui baseline', () => {
    const grown = Object.entries(byFile)
      .filter(([file, n]) => n > (BASELINE[file] ?? 0))
      .map(([file, n]) => `${file}: ${n} (baseline ${BASELINE[file] ?? 0})`)
    expect(grown).toEqual([])
  })
})
