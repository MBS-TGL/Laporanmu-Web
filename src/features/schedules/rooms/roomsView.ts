import type { UrlViewCodec } from '../../../shared/view/useUrlView'
import type { Room } from './types'

export type RoomStatusFilter = '' | 'active' | 'inactive'

/** Bentuk filter Ruang di URL. */
export interface RoomsView {
  search: string
  status: RoomStatusFilter
}

export const ROOMS_VIEW_PARAMS = ['ruang_q', 'ruang_status'] as const

/**
 * Codec filter tab Ruang.
 *
 * `YearsTab` (tab utama halaman Tahun Akademik) memakai `yearSearch` untuk
 * pencariannya. Kunci `ruang_*` menjaga kedua tab tidak saling menimpa saat
 * pengguna berpindah tab.
 */
export const ROOMS_CODEC: UrlViewCodec<RoomsView> = {
  parse: (params) => {
    const status = params.get('ruang_status')
    return {
      search: params.get('ruang_q') ?? '',
      status: status === 'active' || status === 'inactive' ? status : '',
    }
  },
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    if (view.search) next.set('ruang_q', view.search)
    else next.delete('ruang_q')
    if (view.status === 'active' || view.status === 'inactive') {
      next.set('ruang_status', view.status)
    } else {
      next.delete('ruang_status')
    }
    return next
  },
  defaults: () => ({ search: '', status: '' }),
}

export function selectRooms(rooms: Room[], view: RoomsView): Room[] {
  const q = view.search.trim().toLowerCase()
  return rooms.filter((room) => {
    if (view.status === 'active' && !room.is_active) return false
    if (view.status === 'inactive' && room.is_active) return false
    if (!q) return true
    return `${room.name} ${room.code ?? ''} ${room.notes ?? ''}`.toLowerCase().includes(q)
  })
}
