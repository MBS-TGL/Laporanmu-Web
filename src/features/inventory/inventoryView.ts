import type { UrlViewCodec } from '../../shared/view/useUrlView'
import type { ItemCondition } from './types'

const CONDITION_VALUES: ItemCondition[] = ['good', 'light_damaged', 'heavy_damaged', 'lost']

/** Bentuk filter Inventaris di URL. */
export interface InventoryView {
  search: string
  category: string
  condition: ItemCondition | ''
  lowOnly: boolean
}

export const INVENTORY_VIEW_PARAMS = ['q', 'kategori', 'kondisi', 'menipis'] as const

function parseCondition(raw: string | null): ItemCondition | '' {
  if (!raw) return ''
  return CONDITION_VALUES.includes(raw as ItemCondition) ? (raw as ItemCondition) : ''
}

/**
 * Codec filter inventaris.
 *
 * Empat filter dulu `useState`: refresh mengosongkan pencarian, kategori,
 * kondisi, dan "hanya menipis". Nilai default ditulis sebagai ketiadaan
 * parameter supaya URL polos berarti "semua barang".
 */
export const INVENTORY_CODEC: UrlViewCodec<InventoryView> = {
  parse: (params) => ({
    search: params.get('q') ?? '',
    category: params.get('kategori') ?? '',
    condition: parseCondition(params.get('kondisi')),
    lowOnly: params.get('menipis') === '1',
  }),
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    const setOrDelete = (key: string, value: string) => {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setOrDelete('q', view.search)
    setOrDelete('kategori', view.category)
    setOrDelete('kondisi', view.condition)
    if (view.lowOnly) next.set('menipis', '1')
    else next.delete('menipis')
    return next
  },
  defaults: () => ({ search: '', category: '', condition: '', lowOnly: false }),
}
