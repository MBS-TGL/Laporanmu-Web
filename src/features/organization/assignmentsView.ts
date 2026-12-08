import type { UrlViewCodec } from '../../shared/view/useUrlView'

/** Bentuk filter Penugasan Organisasi di URL. */
export interface AssignmentsView {
  search: string
  positionId: string
}

export const ASSIGNMENTS_VIEW_PARAMS = ['tugas_q', 'tugas_pos'] as const

/**
 * Codec filter tab Penugasan.
 *
 * Kunci berprefiks `tugas_` karena halaman Organisasi punya beberapa tab yang
 * berbagi satu query string. Tab ini tidak dipaginasi (jumlah penugasan
 * puluhan), jadi hanya pencarian dan jabatan yang disimpan.
 */
export const ASSIGNMENTS_CODEC: UrlViewCodec<AssignmentsView> = {
  parse: (params) => ({
    search: params.get('tugas_q') ?? '',
    positionId: params.get('tugas_pos') ?? '',
  }),
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    const setOrDelete = (key: string, value: string) => {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setOrDelete('tugas_q', view.search)
    setOrDelete('tugas_pos', view.positionId)
    return next
  },
  defaults: () => ({ search: '', positionId: '' }),
}
