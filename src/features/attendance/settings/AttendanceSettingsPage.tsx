import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TabBar } from '../../../shared/components/TabBar'
import { useFlag } from '../../../shared/hooks/useFeatureFlags'
import { useProfile } from '../../../shared/hooks/useProfile'
import { SettingsDashboardTab } from './SettingsDashboardTab'
import { QrPointsTab } from './QrPointsTab'
import { ShiftTab } from './ShiftTab'
import { MonitoringTab } from './MonitoringTab'
import { FaceTab } from './FaceTab'

const BASE_SECTIONS = ['mode', 'qr-points', 'shifts', 'monitoring'] as const
type SectionKey = (typeof BASE_SECTIONS)[number] | 'face'

/** Nilai `?section=` lama tetap dibaca agar tautan yang sudah dibagikan tidak mati. */
const LEGACY_SECTION: Record<string, SectionKey> = {
  dashboard: 'mode',
  'setting-dashboard': 'mode',
}

interface Section {
  key: SectionKey
  label: string
  render: (active: boolean) => ReactNode
}

const BASE_ITEMS: Omit<Section, 'render'>[] = [
  { key: 'mode', label: 'Mode Presensi' },
  { key: 'qr-points', label: 'Titik Lokasi QR' },
  { key: 'shifts', label: 'Shift Presensi' },
  { key: 'monitoring', label: 'Monitoring' },
]

function useSection(allowed: readonly SectionKey[]): [SectionKey, (key: string) => void] {
  const [params, setParams] = useSearchParams()
  const raw = params.get('section') ?? ''
  const resolved = LEGACY_SECTION[raw] ?? (raw as SectionKey)
  const section: SectionKey = (allowed as readonly string[]).includes(resolved)
    ? resolved
    : 'mode'
  const setSection = (key: string) => {
    const next = new URLSearchParams(params)
    if (key === 'mode') next.delete('section')
    else next.set('section', key)
    setParams(next, { preventScrollReset: true })
  }
  return [section, setSection]
}

/**
 * Shell pengaturan presensi di dalam `/attendance?tab=settings`.
 *
 * Sub-tab memakai `TabBar` gaya pill (pola `AdminPage`), bukan AntD `Tabs`:
 * level 1 (Santri/Mapel/Guru/Mesin/Pengaturan) sudah underline, jadi level 2
 * harus berbeda bentuk agar hirarki terbaca. `TabBar` juga men-scroll
 * horizontal alih-alih menyembunyikan tab ke menu "..." di layar 390px.
 *
 * Panel yang pernah dibuka tetap ter-mount (`hidden`) supaya query dan state
 * lokal tiap bagian tidak diulang saat berpindah pill.
 */
export function AttendanceSettingsPage() {
  const faceEnabled = useFlag('module.face_recognition', false)
  const { role } = useProfile()
  const isAdmin = role === 'developer' || role === 'admin'
  const showFace = faceEnabled && isAdmin

  const allowed: readonly SectionKey[] = showFace ? [...BASE_SECTIONS, 'face'] : BASE_SECTIONS
  const [section, setSection] = useSection(allowed)

  const sections: Section[] = [
    ...BASE_ITEMS.map((item) => ({
      ...item,
      render: (active: boolean) => {
        if (item.key === 'mode') return <SettingsDashboardTab />
        if (item.key === 'qr-points') return <QrPointsTab active={active} />
        if (item.key === 'shifts') return <ShiftTab active={active} />
        return <MonitoringTab active={active} />
      },
    })),
    ...(showFace
      ? [{ key: 'face' as const, label: 'Biometrik', render: (active: boolean) => <FaceTab active={active} /> }]
      : []),
  ]

  // Panel yang pernah dibuka dicatat saat render (bukan effect) agar tidak
  // memicu render berantai — pola yang sama dipakai `AdminPage`.
  const [visited, setVisited] = useState<SectionKey[]>([section])
  if (!visited.includes(section)) setVisited([...visited, section])

  const panelId = (key: SectionKey) => `attendance-settings-panel-${key}`
  const mounted = sections.filter((s) => s.key === section || visited.includes(s.key))

  return (
    <div>
      <TabBar
        variant="pill"
        idPrefix="attendance-settings"
        label="Bagian pengaturan presensi"
        items={sections.map((s) => ({ key: s.key, label: s.label, panelId: panelId(s.key) }))}
        value={section}
        onChange={setSection}
      />

      {mounted.map((s) => {
        const active = s.key === section
        return (
          <div
            key={s.key}
            role="tabpanel"
            id={panelId(s.key)}
            aria-labelledby={`attendance-settings-tab-${s.key}`}
            hidden={!active}
          >
            {s.render(active)}
          </div>
        )
      })}
    </div>
  )
}
