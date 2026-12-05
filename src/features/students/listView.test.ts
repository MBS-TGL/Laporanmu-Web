import { describe, expect, it } from 'vitest'
import {
  LIST_STATUS,
  countFilters,
  defaultView,
  describeView,
  parseListView,
  serializeListView,
  type ListView,
} from './listView'

const parse = (qs: string) => parseListView(new URLSearchParams(qs))

describe('parseListView', () => {
  it('URL kosong memberi tampilan default: santri aktif, halaman 1', () => {
    expect(parse('')).toEqual(defaultView())
  })

  it('status alumni ditolak — lulusan punya tabnya sendiri', () => {
    expect(LIST_STATUS).not.toContain('graduated')
    expect(parse('status=graduated').status).toBe('active')
  })

  it('status pindah dan keluar diterima', () => {
    expect(parse('status=transferred').status).toBe('transferred')
    expect(parse('status=left').status).toBe('left')
  })

  it('nomor halaman tidak valid jatuh ke 1', () => {
    expect(parse('page=abc').page).toBe(1)
    expect(parse('page=-2').page).toBe(1)
    expect(parse('page=0').page).toBe(1)
    expect(parse('page=3').page).toBe(3)
  })

  it('membaca seluruh filter yang dikenal', () => {
    const view = parse('q=budi&sort=points_desc&missing=class&gender=L&points=negative&wafa=unexamined')
    expect(view.search).toBe('budi')
    expect(view.sortBy).toBe('points_desc')
    expect(view.missing).toBe('class')
    expect(view.gender).toBe('L')
    expect(view.pointMode).toBe('negative')
    expect(view.wafaMode).toBe('unexamined')
  })

  it('nilai asing diabaikan, bukan diteruskan', () => {
    const view = parse('missing=ngawur&sort=acak&gender=X&points=netral')
    expect(view.missing).toBeUndefined()
    expect(view.sortBy).toBeUndefined()
    expect(view.gender).toBeUndefined()
    expect(view.pointMode).toBeUndefined()
  })
})

describe('serializeListView', () => {
  const view = (patch: Partial<ListView> = {}): ListView => ({ ...defaultView(), ...patch })

  it('tidak menulis nilai default — URL tetap ringkas', () => {
    expect(serializeListView(defaultView()).toString()).toBe('')
  })

  it('menulis filter non-default', () => {
    const qs = serializeListView(view({ search: ' budi ', classId: 'c1', sortBy: 'name_desc', page: 2 }))
    // Pencarian ditulis apa adanya (spasi ikut) agar input bisa mengetik frasa;
    // pemangkasan hanya untuk pencocokan, bukan untuk nilai di URL.
    expect(qs.get('q')).toBe(' budi ')
    expect(qs.get('classId')).toBe('c1')
    expect(qs.get('sort')).toBe('name_desc')
    expect(qs.get('page')).toBe('2')
  })

  it('mempertahankan tab dan student di URL', () => {
    const prev = new URLSearchParams('tab=active&student=abc')
    const qs = serializeListView(view({ classId: 'c1' }), prev)
    expect(qs.get('tab')).toBe('active')
    expect(qs.get('student')).toBe('abc')
    expect(qs.get('classId')).toBe('c1')
  })

  it('menghapus filter yang sudah tidak aktif', () => {
    const prev = new URLSearchParams('classId=c1&missing=pin&sort=name_asc')
    const qs = serializeListView(defaultView(), prev)
    expect(qs.get('classId')).toBeNull()
    expect(qs.get('missing')).toBeNull()
    expect(qs.get('sort')).toBeNull()
  })

  it('bolak-balik menghasilkan tampilan yang sama', () => {
    const original = view({
      search: 'siti',
      status: 'transferred',
      gender: 'P',
      classId: 'c9',
      dormId: 'd2',
      tag: 'asrama',
      sortBy: 'points_asc',
      missing: 'dorm',
      pointMode: 'positive',
      wafaMode: 'unexamined',
      page: 4,
    })
    expect(parseListView(serializeListView(original))).toEqual(original)
  })
})

describe('countFilters', () => {
  it('mengabaikan pencarian, status default, dan halaman', () => {
    expect(countFilters({ ...defaultView(), search: 'budi', page: 5 })).toBe(0)
  })

  it('menghitung setiap filter lanjutan', () => {
    expect(countFilters({ ...defaultView(), classId: 'c1', missing: 'pin', sortBy: 'name_asc' })).toBe(3)
  })
})

describe('describeView', () => {
  it('merangkum filter dengan bahasa Indonesia', () => {
    expect(describeView({ ...defaultView(), missing: 'class', gender: 'L' })).toBe(
      'santri aktif · putra · tanpa kelas',
    )
  })

  it('menyebut status selain aktif', () => {
    expect(describeView({ ...defaultView(), status: 'left' })).toContain('santri keluar')
  })

  it('menyebut urutan agar tampilan tersimpan tidak ambigu', () => {
    expect(describeView({ ...defaultView(), sortBy: 'points_desc' })).toContain('urut poin tertinggi')
  })

  it('tampilan default tetap punya deskripsi', () => {
    expect(describeView(defaultView())).toBe('santri aktif')
  })
})
