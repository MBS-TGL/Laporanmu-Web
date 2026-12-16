import { useState } from 'react'
import { Tabs } from 'antd'
import { Navigate, useSearchParams } from 'react-router-dom'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { PageHeader } from '../../shared/components/PageHeader'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { YearsTab } from './tabs/YearsTab'
import { SlotsTab } from './tabs/SlotsTab'
import { TransitionTab } from './tabs/TransitionTab'
import { CalendarTab } from './calendar/CalendarTab'

/** Judul & subtitle per tab — dirender shell di ATAS tab bar (pola AttendancePage). */
const YEARS_TAB_META: Record<string, { title: string; subtitle: string }> = {
  years: {
    title: 'Tahun Akademik',
    subtitle: 'Tahun ajaran, semester, dan periode aktif',
  },
  slots: {
    title: 'Slot Jam',
    subtitle: 'Jam pelajaran untuk menyusun jadwal',
  },
  calendar: {
    title: 'Kalender Akademik',
    subtitle: 'Hari efektif belajar, jadwal ujian, dan hari libur pondok/nasional',
  },
  transition: {
    title: 'Transisi & Tutup Semester',
    subtitle: 'Checklist kunci semester dan salin konfigurasi ke periode berikutnya',
  },
}

const TAB_ITEMS = [
  { key: 'years', label: 'Tahun & Semester' },
  { key: 'slots', label: 'Slot Jam' },
  { key: 'calendar', label: 'Kalender Akademik' },
  { key: 'transition', label: 'Transisi Semester' },
]

/** Halaman Tahun Akademik: periode, slot jam, kalender, dan transisi semester (?tab=). */
export function YearsPage() {
  const [searchParams] = useSearchParams()
  const legacyRooms = searchParams.get('tab') === 'rooms'
  const { tab, setTab } = useUrlTab('years', { keys: TAB_ITEMS.map((t) => t.key) })
  const meta = YEARS_TAB_META[tab] ?? YEARS_TAB_META.years
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)

  if (legacyRooms) return <Navigate to="/schedules?tab=rooms" replace />

  return (
    <div>
      <TabActionsContext.Provider value={actionsHost}>
        <ShellStagger>
          <ShellItem>
            <PageHeader
              title={meta.title}
              subtitle={meta.subtitle}
              extra={<div ref={setActionsHost} style={{ display: 'flex', alignItems: 'center' }} />}
            />
          </ShellItem>
          <ShellItem>
            <Tabs
              activeKey={tab}
              onChange={setTab}
              items={TAB_ITEMS.map((t) => ({
                ...t,
                children:
                  t.key === 'slots' ? (
                    <SlotsTab active={tab === 'slots'} />
                  ) : t.key === 'calendar' ? (
                    <CalendarTab active={tab === 'calendar'} />
                  ) : t.key === 'transition' ? (
                    <TransitionTab active={tab === 'transition'} />
                  ) : (
                    <YearsTab active={tab === 'years'} />
                  ),
              }))}
            />
          </ShellItem>
        </ShellStagger>
      </TabActionsContext.Provider>
    </div>
  )
}
