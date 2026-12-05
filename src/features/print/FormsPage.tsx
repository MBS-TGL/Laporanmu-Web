import { useState } from 'react'
import { Tabs } from 'antd'
import { PageHeader } from '../../shared/components/PageHeader'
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
            <Tabs
              activeKey={tab}
              onChange={setTab}
              items={TAB_KEYS.map((key) => ({
                key,
                label: TAB_META[key].label,
                children:
                  key === 'attendance' ? (
                    <AttendanceTab active={tab === 'attendance'} />
                  ) : (
                    <CardsTab active={tab === 'cards'} />
                  ),
              }))}
            />
          </ShellItem>
        </ShellStagger>
      </TabActionsContext.Provider>
    </div>
  )
}
