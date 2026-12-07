import type { UrlViewCodec } from '../../shared/view/useUrlView'
import type { PermitStatus } from './types'

/** Bentuk filter Izin Keluar di URL. */
export interface PermitView {
  search: string
  status: PermitStatus | ''
  classId: string
  from: string
  to: string
}

export const PERMIT_VIEW_PARAMS = ['q', 'status', 'kelas', 'dari', 'sampai'] as const

/**
 * Codec filter izin keluar.
 *
 * Sebelumnya hanya `status` yang tersinkron ke URL, dan caranya
 * `setSearchParams({ status })` — itu MENGHAPUS seluruh parameter lain di URL,
 * termasuk `tab` dan parameter dari halaman lain. Codec ini menulis per kunci
 * di atas `prev`, jadi parameter lain tetap utuh.
 */
export const PERMIT_CODEC: UrlViewCodec<PermitView> = {
  parse: (params) => ({
    search: params.get('q') ?? '',
    status: (params.get('status') as PermitStatus | null) ?? '',
    classId: params.get('kelas') ?? '',
    from: params.get('dari') ?? '',
    to: params.get('sampai') ?? '',
  }),
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    const setOrDelete = (key: string, value: string) => {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setOrDelete('q', view.search)
    setOrDelete('status', view.status)
    setOrDelete('kelas', view.classId)
    setOrDelete('dari', view.from)
    setOrDelete('sampai', view.to)
    return next
  },
  defaults: () => ({ search: '', status: '', classId: '', from: '', to: '' }),
}
