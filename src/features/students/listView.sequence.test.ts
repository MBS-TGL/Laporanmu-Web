import { describe, expect, it } from 'vitest'
import { parseListView, serializeListView, type ListView } from './listView'

/**
 * Regresi: filter yang diset lalu diikuti tulisan kedua pada event yang sama
 * (dulu `resetPage()` setelah `setStatus`) tidak boleh hilang. Kedua tulisan
 * sekarang bertumpuk di atas `URLSearchParams` terbaru, bukan dari closure lama.
 */
describe('tulisan URL beruntun', () => {
  const view = (patch: Partial<ListView> = {}): ListView => ({
    search: '',
    status: 'active',
    gender: undefined,
    classId: undefined,
    dormId: undefined,
    tag: undefined,
    sortBy: undefined,
    missing: undefined,
    pointMode: undefined,
    wafaMode: undefined,
    page: 1,
    ...patch,
  })

  it('tulisan kedua tidak menghapus filter dari tulisan pertama', () => {
    // Tindakan pengguna: pilih kelas lalu kembali ke halaman 1.
    const first = serializeListView(view({ classId: 'c1' }))
    const second = serializeListView({ ...parseListView(first), page: 1 }, first)

    expect(second.get('classId')).toBe('c1')
    expect(second.get('page')).toBeNull()
  })

  it('pencarian bertahan saat filter lain menyusul', () => {
    const afterSearch = serializeListView(view({ search: 'budi' }))
    const afterClass = serializeListView({ ...parseListView(afterSearch), classId: 'c2' }, afterSearch)

    expect(afterClass.get('q')).toBe('budi')
    expect(afterClass.get('classId')).toBe('c2')
  })

  it('spasi di tengah pencarian tidak hilang dan tidak dipangkas di ujung', () => {
    const typed = serializeListView(view({ search: 'budi santoso ' }))
    expect(parseListView(typed).search).toBe('budi santoso ')
  })

  it('pencarian kosong menghapus q dari URL', () => {
    const withSearch = serializeListView(view({ search: 'budi' }))
    const cleared = serializeListView({ ...parseListView(withSearch), search: '' }, withSearch)
    expect(cleared.get('q')).toBeNull()
  })
})
