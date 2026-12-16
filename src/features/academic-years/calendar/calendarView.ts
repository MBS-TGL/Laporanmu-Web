import type { UrlViewCodec } from '../../../shared/view/useUrlView'

export type CalendarKindFilter = 'all' | 'ujian' | 'libur' | 'kegiatan'
export type CalendarTargetFilter = 'ALL' | 'SMP' | 'SMA'
export type CalendarMode = 'list' | 'calendar'

export interface CalendarView {
  search: string
  kind: CalendarKindFilter
  target: CalendarTargetFilter
  mode: CalendarMode
}

export const CALENDAR_VIEW_PARAMS = [
  'kalender_q',
  'kalender_jenis',
  'kalender_jenjang',
  'kalender_tampilan',
] as const

export const CALENDAR_CODEC: UrlViewCodec<CalendarView> = {
  parse: (params) => {
    const kind = params.get('kalender_jenis')
    const target = params.get('kalender_jenjang')
    const mode = params.get('kalender_tampilan')
    return {
      search: params.get('kalender_q') ?? '',
      kind: kind === 'ujian' || kind === 'libur' || kind === 'kegiatan' ? kind : 'all',
      target: target === 'SMP' || target === 'SMA' ? target : 'ALL',
      mode: mode === 'calendar' ? 'calendar' : 'list',
    }
  },
  serialize: (view, prev) => {
    const next = new URLSearchParams(prev)
    if (view.search) next.set('kalender_q', view.search)
    else next.delete('kalender_q')
    if (view.kind !== 'all') next.set('kalender_jenis', view.kind)
    else next.delete('kalender_jenis')
    if (view.target !== 'ALL') next.set('kalender_jenjang', view.target)
    else next.delete('kalender_jenjang')
    if (view.mode === 'calendar') next.set('kalender_tampilan', 'calendar')
    else next.delete('kalender_tampilan')
    return next
  },
  defaults: () => ({ search: '', kind: 'all', target: 'ALL', mode: 'list' }),
}
