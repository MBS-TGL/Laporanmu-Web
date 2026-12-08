import type { UrlViewCodec } from '../../shared/view/useUrlView'
import type { LetterDirection, LetterGroup } from './types'

const GROUPS: LetterGroup[] = ['bk', 'kedinasan', 'akademik', 'general']

/** Bentuk filter arsip surat di URL. */
export interface LettersView {
  search: string
  group: LetterGroup | ''
  direction: LetterDirection | ''
  page: number
}

export const LETTERS_VIEW_PARAMS = ['q', 'grup', 'arah', 'hal'] as const

/**
 * Codec filter arsip surat.
 *
 * `LettersTab` dirender di dua tempat: tab Persuratan dan tab Surat Resmi di
 * Bimbingan Konseling (`fixedGroup="bk"`). Saat `fixedGroup` diberikan,
 * kelompoknya dikunci oleh pemanggil dan nilai di URL diabaikan — kalau tidak,
 * tab BK bisa menampilkan surat kedinasan karena URL menyimpan grup lain.
 */
export const LETTERS_CODEC: UrlViewCodec<LettersView> = {
  parse: (params) => {
    const group = params.get('grup')
    const direction = params.get('arah')
    const page = Number(params.get('hal') ?? '1')
    return {
      search: params.get('q') ?? '',
      group: GROUPS.includes(group as LetterGroup) ? (group as LetterGroup) : '',
      direction: direction === 'outgoing' || direction === 'incoming' ? direction : '',
      page: Number.isFinite(page) && page > 0 ? page : 1,
    }
  },
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    const setOrDelete = (key: string, value: string) => {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setOrDelete('q', view.search)
    setOrDelete('grup', view.group)
    setOrDelete('arah', view.direction)
    setOrDelete('hal', view.page > 1 ? String(view.page) : '')
    return next
  },
  defaults: () => ({ search: '', group: '', direction: '', page: 1 }),
}
