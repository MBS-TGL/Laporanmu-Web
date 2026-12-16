import { useMemo, useState } from 'react'
import { Calendar, theme } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { impactLabel, timeRangeLabel } from '../calendarMeta'
import type { CalendarEvent } from '../types'

interface CalendarMonthViewProps {
  events: CalendarEvent[]
  canWrite: boolean
  onEdit: (event: CalendarEvent) => void
}

const MAX_DAYS_PER_EVENT = 400

export function CalendarMonthView({ events, canWrite, onEdit }: CalendarMonthViewProps) {
  const { token } = theme.useToken()
  const [selectedDate, setSelectedDate] = useState<Dayjs>(() => dayjs())

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>()
    for (const event of events) {
      let cursor = dayjs(event.start_date)
      const end = dayjs(event.end_date)
      let guard = 0
      while (
        (cursor.isBefore(end, 'day') || cursor.isSame(end, 'day')) &&
        guard < MAX_DAYS_PER_EVENT
      ) {
        const key = cursor.format('YYYY-MM-DD')
        const list = map.get(key) ?? []
        list.push(event)
        map.set(key, list)
        cursor = cursor.add(1, 'day')
        guard += 1
      }
    }
    return map
  }, [events])

  const cellRender = (date: Dayjs) => {
    const list = eventsByDate.get(date.format('YYYY-MM-DD'))
    if (!list || list.length === 0) return null
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {list.slice(0, 3).map((event) => (
          <button
            key={event.id}
            type="button"
            disabled={!canWrite}
            title={`${event.title} · ${impactLabel(event.impact, event.category)}${
              timeRangeLabel(event.start_time, event.end_time)
                ? ` · ${timeRangeLabel(event.start_time, event.end_time)}`
                : ''
            }`}
            onClick={(e) => {
              e.stopPropagation()
              if (canWrite) onEdit(event)
            }}
            style={{
              fontSize: 10.5,
              lineHeight: '17px',
              padding: '0 4px',
              border: `1px solid ${token.colorBorderSecondary}`,
              borderRadius: 4,
              background: token.colorFillQuaternary,
              color: token.colorTextSecondary,
              textAlign: 'left',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              cursor: canWrite ? 'pointer' : 'default',
            }}
          >
            {event.title}
          </button>
        ))}
        {list.length > 3 && (
          <span style={{ fontSize: 10, color: token.colorTextTertiary, paddingLeft: 2 }}>
            +{list.length - 3} agenda
          </span>
        )}
      </div>
    )
  }

  return (
    <Calendar
      cellRender={cellRender}
      value={selectedDate}
      onSelect={(date) => setSelectedDate(date)}
    />
  )
}
