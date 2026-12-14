import { describe, expect, it } from 'vitest'
import {
  STUDENT_GROUPS,
  STUDENT_TAB_ITEMS,
  STUDENT_TAB_LEGACY,
  STUDENT_TAB_META,
} from './studentTabs'

const KEYS = STUDENT_TAB_ITEMS.map((t) => t.key)

describe('peta tab Santri', () => {
  it('setiap tab muncul tepat satu kali di grup', () => {
    const grouped = STUDENT_GROUPS.flatMap((g) => g.subs)
    expect(new Set(grouped).size).toBe(grouped.length)
    for (const key of KEYS) {
      expect(grouped.filter((k) => k === key), `tab "${key}"`).toHaveLength(1)
    }
  })

  it('grup tidak memuat sub yang tidak dikenal', () => {
    const unknown = STUDENT_GROUPS.flatMap((g) => g.subs).filter((k) => !KEYS.includes(k))
    expect(unknown).toEqual([])
  })

  it('setiap tab punya judul dan subtitle', () => {
    for (const key of KEYS) {
      const meta = STUDENT_TAB_META[key]
      expect(meta, `meta tab "${key}"`).toBeDefined()
      expect(meta.title.trim()).not.toBe('')
      expect(meta.subtitle(10).trim()).not.toBe('')
    }
  })

  it('kunci grup unik dan tidak ada grup kosong', () => {
    const groupKeys = STUDENT_GROUPS.map((g) => g.key)
    expect(new Set(groupKeys).size).toBe(groupKeys.length)
    for (const group of STUDENT_GROUPS) {
      expect(group.subs.length, `grup "${group.key}"`).toBeGreaterThan(0)
    }
  })

  it('nilai legacy menunjuk ke tab yang ada', () => {
    for (const [from, to] of Object.entries(STUDENT_TAB_LEGACY)) {
      expect(KEYS, `legacy "${from}"`).toContain(to)
    }
  })
})
