import { useState } from 'react'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { AttendanceTab } from './tabs/AttendanceTab'
import { CardsTab } from './tabs/CardsTab'

const TAB_META = {
  attendance: {
    label: 'Daftar Hadir',
    subtitle: 'Lembar hadir kosong per kelas atau kegiatan',
  },
  cards: {
    label: 'Kartu & Label',
    subtitle: 'Kartu ujian dan label nama per lembar',
  },
} as const

const TAB_KEYS = ['attendance', 'cards'] as const

/**
 * Formulir: dokumen cetak yang DIISI TANGAN, bukan dihitung dari data.
 * Dokumen yang isinya diturunkan dari nilai tetap di Dokumen Akademik.
 */
export function FormsPage() {
  const { tab, setTab } = useUrlTab('attendance', { keys: TAB_KEYS })
  const meta = TAB_META[tab as keyof typeof TAB_META] ?? TAB_META.attendance
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])

  return (
    <div>
      <TabActionsContext.Provider value={actionsHost}>
        <ShellStagger>
          <ShellItem>
            <PageHeader
              title="Formulir & Kartu"
              subtitle={meta.subtitle}
              extra={
                <div
                  ref={setActionsHost}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
                />
              }
            />
          </ShellItem>
          <ShellItem>
            <TabBar
              variant="underline"
              idPrefix="forms"
              label="Bagian formulir"
              items={TAB_KEYS.map((key) => ({
                key,
                label: TAB_META[key].label,
                panelId: `forms-panel-${key}`,
              }))}
              value={tab}
              onChange={setTab}
            />
            {TAB_KEYS.filter((key) => key === tab || visited.includes(key)).map((key) => (
              <div
                key={key}
                role="tabpanel"
                id={`forms-panel-${key}`}
                aria-labelledby={`forms-tab-${key}`}
                hidden={key !== tab}
                tabIndex={0}
              >
                {key === 'attendance' ? (
                  <AttendanceTab active={tab === 'attendance'} />
                ) : (
                  <CardsTab active={tab === 'cards'} />
                )}
              </div>
            ))}
          </ShellItem>
        </ShellStagger>
      </TabActionsContext.Provider>
    </div>
  )
}
