import { useState } from 'react'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { ActivityTab } from './tabs/ActivityTab'
import { AttendanceTab } from './tabs/AttendanceTab'
import { ScoresTab } from './tabs/ScoresTab'

const TAB_META: Record<string, { title: string; subtitle: string }> = {
  activity: {
    title: 'Ekstrakurikuler',
    subtitle: 'Kegiatan, pembina, dan anggota',
  },
  scores: {
    title: 'Ekstrakurikuler',
    subtitle: 'Predikat dan deskripsi anggota per kegiatan',
  },
  attendance: {
    title: 'Ekstrakurikuler',
    subtitle: 'Kehadiran santri per kegiatan',
  },
}

const TAB_ITEMS = [
  { key: 'activity', label: 'Kegiatan' },
  { key: 'attendance', label: 'Absensi' },
  { key: 'scores', label: 'Nilai' },
]

/** Halaman Ekstrakurikuler: kegiatan & presensi bulanan dalam satu route (?tab=). */
export function ExtracurricularPage() {
  const { tab, setTab } = useUrlTab('activity', { legacy: { kegiatan: 'activity', presensi: 'attendance' } })
  const meta = TAB_META[tab] ?? TAB_META.activity
  // Host aksi di kanan judul halaman — diisi tiap tab via useTabActions (pola HalaqahPage)
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])

  return (
    <TabActionsContext.Provider value={actionsHost}>
      <PageHeader
        title={meta.title}
        subtitle={meta.subtitle}
        extra={<div ref={setActionsHost} style={{ display: 'flex', alignItems: 'center' }} />}
      />
      <TabBar
        variant="underline"
        idPrefix="extracurricular"
        label="Bagian ekstrakurikuler"
        items={TAB_ITEMS.map((item) => ({
          key: item.key,
          label: item.label,
          panelId: `extracurricular-panel-${item.key}`,
        }))}
        value={tab}
        onChange={setTab}
      />
      {TAB_ITEMS.filter((item) => item.key === tab || visited.includes(item.key)).map((item) => (
        <div
          key={item.key}
          role="tabpanel"
          id={`extracurricular-panel-${item.key}`}
          aria-labelledby={`extracurricular-tab-${item.key}`}
          hidden={item.key !== tab}
          tabIndex={0}
        >
          {item.key === 'attendance' ? (
            <AttendanceTab active={tab === 'attendance'} />
          ) : item.key === 'scores' ? (
            <ScoresTab active={tab === 'scores'} />
          ) : (
            <ActivityTab active={tab === 'activity'} />
          )}
        </div>
      ))}
    </TabActionsContext.Provider>
  )
}
