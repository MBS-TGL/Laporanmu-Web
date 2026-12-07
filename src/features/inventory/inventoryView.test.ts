import { describe, expect, it } from 'vitest'
import { INVENTORY_CODEC } from './inventoryView'

describe('INVENTORY_CODEC', () => {
  it('URL polos berarti semua barang', () => {
    expect(INVENTORY_CODEC.parse(new URLSearchParams(''))).toEqual({
      search: '',
      category: '',
      condition: '',
      lowOnly: false,
    })
  })

  it('membaca keempat filter', () => {
    expect(
      INVENTORY_CODEC.parse(
        new URLSearchParams('q=meja&kategori=atk&kondisi=light_damaged&menipis=1'),
      ),
    ).toEqual({
      search: 'meja',
      category: 'atk',
      condition: 'light_damaged',
      lowOnly: true,
    })
  })

  it('kondisi tidak dikenal dibaca sebagai semua', () => {
    expect(INVENTORY_CODEC.parse(new URLSearchParams('kondisi=rusak')).condition).toBe('')
  })

  it('flag menipis nonaktif tidak menulis menipis=0', () => {
    const params = INVENTORY_CODEC.serialize(
      { search: '', category: '', condition: '', lowOnly: false },
      new URLSearchParams(''),
    )
    expect(params.has('menipis')).toBe(false)
  })

  it('round-trip menghasilkan tampilan yang sama', () => {
    const view = {
      search: 'kursi',
      category: 'furnitur',
      condition: 'heavy_damaged' as const,
      lowOnly: true,
    }
    expect(INVENTORY_CODEC.parse(INVENTORY_CODEC.serialize(view, new URLSearchParams('')))).toEqual(view)
  })
})
