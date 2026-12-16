import { useState } from 'react'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { DataTab } from './tabs/DataTab'
import { CurriculumTab } from './tabs/CurriculumTab'

const SUBJECT_TAB_KEYS = ['data', 'curriculum'] as const

const SUBJECT_TAB_ITEMS = [
  { key: 'data', label: 'Data Mapel' },
  { key: 'curriculum', label: 'CP/TP' },
]

const SUBJECT_TAB_META: Record<string, { title: string; subtitle: string }> = {
  data: {
    title: 'Mata Pelajaran',
    subtitle: 'Daftar mata pelajaran, kelompok, dan beban jam',
  },
  curriculum: {
    title: 'Mata Pelajaran',
    subtitle: 'Capaian dan tujuan pembelajaran per mata pelajaran',
  },
}

/** Halaman Mata Pelajaran: data mapel dan CP/TP dalam satu route bertab (?tab=). */
export function SubjectsPage() {
  const { tab, setTab } = useUrlTab('data', { keys: SUBJECT_TAB_KEYS })
  const meta = SUBJECT_TAB_META[tab] ?? SUBJECT_TAB_META.data
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])

  return (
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
            idPrefix="subjects"
            label="Bagian mata pelajaran"
            items={SUBJECT_TAB_ITEMS.map((item) => ({
              key: item.key,
              label: item.label,
              panelId: `subjects-panel-${item.key}`,
            }))}
            value={tab}
            onChange={setTab}
          />
          {SUBJECT_TAB_ITEMS.filter((item) => item.key === tab || visited.includes(item.key)).map(
            (item) => (
              <div
                key={item.key}
                role="tabpanel"
                id={`subjects-panel-${item.key}`}
                aria-labelledby={`subjects-tab-${item.key}`}
                hidden={item.key !== tab}
                tabIndex={0}
              >
                {item.key === 'curriculum' ? (
                  <CurriculumTab active={tab === 'curriculum'} />
                ) : (
                  <DataTab active={tab === 'data'} />
                )}
              </div>
            ),
          )}
        </ShellItem>
      </ShellStagger>
    </TabActionsContext.Provider>
  )
}
