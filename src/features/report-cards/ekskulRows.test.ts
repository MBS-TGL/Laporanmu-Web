import { describe, expect, it } from 'vitest'
import { mergeEkskulRows } from './ekskulRows'

describe('mergeEkskulRows', () => {
  it('menambahkan kegiatan live yang belum ada di rapor', () => {
    const rows = mergeEkskulRows(
      [],
      [{ name: 'Hizbul Wathan', predicate: 'A', note: 'Aktif' }],
    )
    expect(rows).toEqual([{ name: 'Hizbul Wathan', predicate: 'A', note: 'Aktif' }])
  })

  it('mempertahankan predikat/deskripsi tersimpan dan mengisi yang masih kosong', () => {
    const rows = mergeEkskulRows(
      [{ name: 'Hizbul Wathan', predicate: null, note: 'Aktif dan disiplin' }],
      [{ name: 'Hizbul Wathan', predicate: 'B', note: 'Catatan live' }],
    )
    expect(rows).toEqual([
      { name: 'Hizbul Wathan', predicate: 'B', note: 'Aktif dan disiplin' },
    ])
  })

  it('nilai manual tersimpan menang atas data live', () => {
    const rows = mergeEkskulRows(
      [{ name: 'Futsal', predicate: 'B', note: 'Baik' }],
      [{ name: 'Futsal', predicate: 'A', note: '' }],
    )
    expect(rows[0].predicate).toBe('B')
  })

  it('mengabaikan nama kosong dan duplikat', () => {
    const rows = mergeEkskulRows(
      [
        { name: '  ', predicate: 'A', note: '' },
        { name: 'Panahan', predicate: 'B', note: 'Fokus' },
        { name: 'panahan', predicate: 'C', note: 'Duplikat' },
      ],
      [{ name: 'PANAHAN', predicate: 'A', note: '' }],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]).toEqual({ name: 'Panahan', predicate: 'B', note: 'Fokus' })
  })

  it('memetakan kolom score lama ke predikat', () => {
    const rows = mergeEkskulRows(
      [{ name: 'Futsal', note: null, score: 92 } as never],
      [],
    )
    expect(rows[0]).toEqual({ name: 'Futsal', predicate: 'A', note: null })
  })
})
