import type { UrlViewCodec } from '../../shared/view/useUrlView'
import type { TimeSlot } from './types'

export type SlotKindFilter = '' | 'kbm' | 'non-kbm'

export interface SlotsView {
  search: string
  kind: SlotKindFilter
}

export const SLOTS_VIEW_PARAMS = ['slot_q', 'slot_jenis'] as const

export const SLOTS_CODEC: UrlViewCodec<SlotsView> = {
  parse: (params) => {
    const kind = params.get('slot_jenis')
    return {
      search: params.get('slot_q') ?? '',
      kind: kind === 'kbm' || kind === 'non-kbm' ? kind : '',
    }
  },
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    if (view.search) next.set('slot_q', view.search)
    else next.delete('slot_q')
    if (view.kind === 'kbm' || view.kind === 'non-kbm') next.set('slot_jenis', view.kind)
    else next.delete('slot_jenis')
    return next
  },
  defaults: () => ({ search: '', kind: '' }),
}

export function selectSlots(slots: TimeSlot[], view: SlotsView): TimeSlot[] {
  const q = view.search.trim().toLowerCase()
  return slots.filter((slot) => {
    if (view.kind === 'kbm' && slot.is_break) return false
    if (view.kind === 'non-kbm' && !slot.is_break) return false
    if (!q) return true
    return slot.name.toLowerCase().includes(q)
  })
}
