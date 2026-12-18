import { lazy, memo, Suspense, useState } from 'react'
import { LoadingBlock } from '../../shared/components/LoadingBlock'
import { Navigate, useSearchParams } from 'react-router-dom'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { YearsTab } from './tabs/YearsTab'

// Tab non-default dimuat saat dibuka (memo: keep-alive tidak render ulang).
const SlotsTab = memo(
  lazy(() => import('./tabs/SlotsTab').then((m) => ({ default: m.SlotsTab }))),
)
const TransitionTab = memo(
  lazy(() => import('./tabs/TransitionTab').then((m) => ({ default: m.TransitionTab }))),
)
const CalendarTab = memo(
  lazy(() => import('./calendar/CalendarTab').then((m) => ({ default: m.CalendarTab }))),
)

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
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])

  if (legacyRooms) return <Navigate to="/schedules?tab=rooms" replace />

  const renderTab = (key: string) => {
    switch (key) {
      case 'slots':
        return <SlotsTab active={tab === 'slots'} />
      case 'calendar':
        return <CalendarTab active={tab === 'calendar'} />
      case 'transition':
        return <TransitionTab active={tab === 'transition'} />
      default:
        return <YearsTab active={tab === 'years'} />
    }
  }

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
            <TabBar
              variant="underline"
              idPrefix="academic-years"
              label="Bagian tahun akademik"
              items={TAB_ITEMS.map((item) => ({
                key: item.key,
                label: item.label,
                panelId: `academic-years-panel-${item.key}`,
              }))}
              value={tab}
              onChange={setTab}
            />
            {TAB_ITEMS.filter((item) => item.key === tab || visited.includes(item.key)).map(
              (item) => (
                <div
                  key={item.key}
                  role="tabpanel"
                  id={`academic-years-panel-${item.key}`}
                  aria-labelledby={`academic-years-tab-${item.key}`}
                  hidden={item.key !== tab}
                  tabIndex={0}
                >
                  <Suspense fallback={<LoadingBlock minHeight={260} />}>{renderTab(item.key)}</Suspense>
                </div>
              ),
            )}
          </ShellItem>
        </ShellStagger>
      </TabActionsContext.Provider>
    </div>
  )
}
