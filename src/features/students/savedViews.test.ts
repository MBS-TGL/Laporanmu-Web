import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_SAVED_VIEWS, deleteSavedView, loadSavedViews, saveSavedView } from './savedViews'

/** Penyimpanan in-memory — cukup untuk menguji bentuk data & batas jumlah. */
function stubStorage(seed: Record<string, string> = {}) {
  const map = new Map(Object.entries(seed))
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  }
}

describe('tampilan tersimpan', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', stubStorage())
  })

  it('menyimpan lalu memuat kembali nama dan query', () => {
    saveSavedView('u1', 'Tanpa nomor WA', 'missing=phone')
    const views = loadSavedViews('u1')
    expect(views).toHaveLength(1)
    expect(views[0]).toMatchObject({ name: 'Tanpa nomor WA', query: 'missing=phone' })
    expect(views[0].id).toBeTruthy()
    expect(views[0].createdAt).toBeTruthy()
  })

  it('tiap pengguna punya daftar sendiri', () => {
    saveSavedView('u1', 'Punya saya', 'missing=pin')
    expect(loadSavedViews('u2')).toHaveLength(0)
    expect(loadSavedViews('u1')).toHaveLength(1)
  })

  it('tanpa userId tidak menyimpan apa pun', () => {
    expect(loadSavedViews(undefined)).toEqual([])
  })

  it('entri baru muncul di depan', () => {
    saveSavedView('u1', 'Pertama', 'missing=phone')
    saveSavedView('u1', 'Kedua', 'missing=pin')
    expect(loadSavedViews('u1').map((v) => v.name)).toEqual(['Kedua', 'Pertama'])
  })

  it('melebihi batas membuang entri terlama', () => {
    for (let i = 0; i < MAX_SAVED_VIEWS + 5; i += 1) {
      saveSavedView('u1', `Tampilan ${i}`, `page=${i + 1}`)
    }
    const views = loadSavedViews('u1')
    expect(views).toHaveLength(MAX_SAVED_VIEWS)
    expect(views[0].name).toBe(`Tampilan ${MAX_SAVED_VIEWS + 4}`)
  })

  it('menghapus satu entri menyisakan yang lain', () => {
    saveSavedView('u1', 'A', 'missing=phone')
    saveSavedView('u1', 'B', 'missing=pin')
    const target = loadSavedViews('u1').find((v) => v.name === 'A')!
    const next = deleteSavedView('u1', target.id)
    expect(next.map((v) => v.name)).toEqual(['B'])
    expect(loadSavedViews('u1')).toHaveLength(1)
  })

  it('data rusak atau storage yang melempar error tidak mematikan halaman', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    })
    expect(loadSavedViews('u1')).toEqual([])
    expect(() => saveSavedView('u1', 'X', 'missing=pin')).not.toThrow()
  })
})
