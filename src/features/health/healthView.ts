import type { UrlViewCodec } from '../../shared/view/useUrlView'
import type { HealthPeriod, HealthStatus } from './types'

export type HealthTab = 'rekam' | 'observasi' | 'stok'

const PERIOD_VALUES: HealthPeriod[] = ['today', '7d', '30d', 'all']
const STATUS_VALUES: (HealthStatus | 'all')[] = ['all', 'UKS', 'Dormitory', 'Returned']

/** Bentuk filter & tab Kesehatan di URL. */
export interface HealthView {
  search: string
  period: HealthPeriod
  status: HealthStatus | 'all'
  className: string
  tab: HealthTab
}

export const HEALTH_VIEW_PARAMS = ['q', 'periode', 'status', 'kelas'] as const
export const HEALTH_TAB_KEYS: HealthTab[] = ['rekam', 'observasi', 'stok']

function pick<T extends string>(raw: string | null, values: T[], fallback: T): T {
  if (!raw) return fallback
  return (values as string[]).includes(raw) ? (raw as T) : fallback
}

/**
 * Codec filter Kesehatan + tab aktif.
 *
 * Tab disertakan karena beberapa aksi di halaman ini menulis tab DAN filter
 * sekaligus (mis. "lihat keluhan ini" membuka tab Rekam dengan pencarian
 * terisi). Dua tulisan terpisah ke setSearchParams saling menimpa, jadi
 * keduanya harus satu patch.
 *
 * `medSearch` sengaja tidak ikut: itu pencarian stok obat yang hanya hidup
 * selama tab Stok dibuka, dan menyimpannya di URL akan membuat angka obat
 * yang terlihat setelah refresh membingungkan.
 */
export const HEALTH_CODEC: UrlViewCodec<HealthView> = {
  parse: (params) => ({
    search: params.get('q') ?? '',
    period: pick(params.get('periode'), PERIOD_VALUES, 'all'),
    status: pick(params.get('status'), STATUS_VALUES, 'all'),
    className: params.get('kelas') ?? '',
    tab: pick(params.get('tab'), HEALTH_TAB_KEYS, 'rekam'),
  }),
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    const setOrDelete = (key: string, value: string) => {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setOrDelete('q', view.search)
    setOrDelete('periode', view.period === 'all' ? '' : view.period)
    setOrDelete('status', view.status === 'all' ? '' : view.status)
    setOrDelete('kelas', view.className)
    setOrDelete('tab', view.tab === 'rekam' ? '' : view.tab)
    return next
  },
  defaults: () => ({ search: '', period: 'all', status: 'all', className: '', tab: 'rekam' }),
}
