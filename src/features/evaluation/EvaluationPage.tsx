import { useState } from 'react'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { ShellStagger, ShellItem } from '../../shared/components/ShellMotion'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { ManageTab } from './tabs/ManageTab'
import { ResultsTab } from './tabs/ResultsTab'

const TAB_META: Record<string, { subtitle: string }> = {
  manage: { subtitle: 'Buat angket, terbitkan token, dan kelola pertanyaan' },
  results: { subtitle: 'Analisis dimensi, MBTI, dan sosiogram' },
}

const TAB_ITEMS = [
  { key: 'manage', label: 'Kelola Angket' },
  { key: 'results', label: 'Hasil' },
]

/** Halaman Pusat Evaluasi — 1 route bertab `?tab=`. */
export function EvaluationPage() {
  const { tab, setTab } = useUrlTab('manage', { keys: ['manage', 'results'] })
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])

  return (
    <ShellStagger>
      <TabActionsContext.Provider value={actionsHost}>
        <ShellItem>
          <PageHeader
            title="Evaluasi & Asesmen"
            subtitle={TAB_META[tab]?.subtitle ?? TAB_META.manage.subtitle}
            extra={<div ref={setActionsHost} style={{ display: 'flex', alignItems: 'center' }} />}
          />
        </ShellItem>
        <ShellItem>
          <TabBar
            variant="underline"
            idPrefix="evaluation"
            label="Bagian evaluasi"
            items={TAB_ITEMS.map((item) => ({
              key: item.key,
              label: item.label,
              panelId: `evaluation-panel-${item.key}`,
            }))}
            value={tab}
            onChange={setTab}
          />
          {TAB_ITEMS.filter((item) => item.key === tab || visited.includes(item.key)).map(
            (item) => (
              <div
                key={item.key}
                role="tabpanel"
                id={`evaluation-panel-${item.key}`}
                aria-labelledby={`evaluation-tab-${item.key}`}
                hidden={item.key !== tab}
                tabIndex={0}
              >
                {item.key === 'results' ? (
                  <ResultsTab active={tab === 'results'} />
                ) : (
                  <ManageTab active={tab === 'manage'} />
                )}
              </div>
            ),
          )}
        </ShellItem>
      </TabActionsContext.Provider>
    </ShellStagger>
  )
}
