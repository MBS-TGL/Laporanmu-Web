import type { DormGender, DormStatus } from './types'
import type { UrlViewCodec } from '../../shared/view/useUrlView'

export type DormViewMode = 'table' | 'board'

/** Tab halaman asrama. */
export type DormTab = 'rooms' | 'penempatan' | 'inspeksi' | 'piket' | 'riwayat'

const DORM_TABS: DormTab[] = ['rooms', 'penempatan', 'inspeksi', 'piket', 'riwayat']

function parseTab(value: string | null): DormTab {
  return DORM_TABS.includes(value as DormTab) ? (value as DormTab) : 'rooms'
}

/** Bentuk filter Dorm di URL. `search` wajib ada: kontrak useUrlView. */
export interface DormView {
  search: string
  gender: DormGender | ''
  status: DormStatus | ''
  musyrif: string
  penuh: boolean
  tersedia: boolean
  tab: DormTab
}

/**
 * Parameter yang dimiliki daftar kamar. Dipakai useUrlView untuk mendeteksi
 * "URL polos" dan memutuskan kapan filter tersimpan boleh dipulihkan.
 * `tab` ikut: tab hidup di URL supaya refresh dan tautan mengembalikan
 * tampilan yang sama (dulu `defaultActiveKey` sehingga tab tidak bisa dibagikan).
 */
export const DORM_VIEW_PARAMS = ['q', 'gender', 'status', 'musyrif', 'penuh', 'tersedia', 'tab'] as const

/**
 * Codec filter kamar asrama.
 *
 * Nilai default ditulis sebagai ketiadaan parameter, bukan `gender=all`: URL
 * polos harus berarti "tanpa filter", supaya tautan yang dibagikan tidak
 * membawa sampah dan perbandingan dengan tampilan tersimpan tetap sederhana.
 */
export const DORM_CODEC: UrlViewCodec<DormView> = {
  parse: (params) => ({
    search: params.get('q') ?? '',
    gender: (params.get('gender') as DormGender | null) ?? '',
    status: (params.get('status') as DormStatus | null) ?? '',
    musyrif: params.get('musyrif') ?? '',
    penuh: params.get('penuh') === '1',
    tersedia: params.get('tersedia') === '1',
    tab: parseTab(params.get('tab')),
  }),
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    const setOrDelete = (key: string, value: string) => {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setOrDelete('q', view.search)
    setOrDelete('gender', view.gender)
    setOrDelete('status', view.status)
    setOrDelete('musyrif', view.musyrif)
    // Flag hanya ditulis saat aktif; `penuh=0` tidak pernah muncul di URL.
    if (view.penuh) next.set('penuh', '1')
    else next.delete('penuh')
    if (view.tersedia) next.set('tersedia', '1')
    else next.delete('tersedia')
    setOrDelete('tab', view.tab === 'rooms' ? '' : view.tab)
    return next
  },
  defaults: () => ({
    search: '',
    gender: '',
    status: '',
    musyrif: '',
    penuh: false,
    tersedia: false,
    tab: 'rooms',
  }),
}
