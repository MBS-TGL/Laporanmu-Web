import { lazy, memo, Suspense, useState } from 'react'
import { LoadingBlock } from '../../shared/components/LoadingBlock'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { TabBar } from '../../shared/components/TabBar'
import { ReportsPage as ReportsPageRaw } from './ReportsPage'

// Catatan (tab default) statis; Aturan & Skorsing dimuat saat dibuka.
// memo menjaga panel keep-alive tersembunyi tidak render ulang.
const ReportsPage = memo(ReportsPageRaw)
const RulesPage = memo(
  lazy(() => import('./RulesPage').then((m) => ({ default: m.RulesPage }))),
)
const SuspensionPage = memo(
  lazy(() => import('../suspension/SuspensionPage').then((m) => ({ default: m.SuspensionPage }))),
)

const DISIPLIN_TAB_ITEMS = [
  { key: 'notes', label: 'Catatan' },
  { key: 'suspension', label: 'Skorsing' },
  { key: 'rules', label: 'Aturan' },
]

const TAB_SUBTITLE: Record<string, string> = {
  notes: 'Riwayat pelanggaran dan prestasi santri',
  rules: 'Daftar pelanggaran, prestasi, dan bobot poin',
  suspension: 'Skorsing dan pembinaan bersama wali',
}

/**
 * Halaman Poin & Disiplin — satu route untuk domain disiplin (pola ?tab=,
 * lihat SKILLS.md §Skill 2): catatan, skorsing, dan aturan.
 * Detail skorsing dibuka sebagai drawer dari tab Skorsing.
 */
export function DisiplinPage() {
  const { tab, setTab } = useUrlTab('notes', {
    keys: DISIPLIN_TAB_ITEMS.map((item) => item.key),
    legacy: { catatan: 'notes', aturan: 'rules', skorsing: 'suspension' },
  })
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)

  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])

  const panelId = (key: string) => `discipline-panel-${key}`

  const renderTab = (key: string) => {
    switch (key) {
      case 'rules':
        return <RulesPage active={tab === 'rules'} />
      case 'suspension':
        return <SuspensionPage active={tab === 'suspension'} />
      default:
        return <ReportsPage active={tab === 'notes'} />
    }
  }

  return (
    <TabActionsContext.Provider value={actionsHost}>
      <ShellStagger>
        <ShellItem>
          <PageHeader
            title="Poin & Disiplin"
            subtitle={TAB_SUBTITLE[tab] ?? TAB_SUBTITLE.notes}
            extra={<div ref={setActionsHost} style={{ display: 'flex', alignItems: 'center', gap: 8 }} />}
          />
        </ShellItem>
        <ShellItem>
          <TabBar
            variant="underline"
            idPrefix="discipline"
            label="Bagian disiplin"
            items={DISIPLIN_TAB_ITEMS.map((item) => ({
              key: item.key,
              label: item.label,
              panelId: panelId(item.key),
            }))}
            value={tab}
            onChange={setTab}
          />
          {DISIPLIN_TAB_ITEMS.filter((item) => item.key === tab || visited.includes(item.key)).map(
            (item) => {
              const isActive = item.key === tab
              return (
                <div
                  key={item.key}
                  role="tabpanel"
                  id={panelId(item.key)}
                  aria-labelledby={`discipline-tab-${item.key}`}
                  hidden={!isActive}
                  tabIndex={0}
                >
                  <Suspense fallback={<LoadingBlock minHeight={260} />}>{renderTab(item.key)}</Suspense>
                </div>
              )
            },
          )}
        </ShellItem>
      </ShellStagger>
    </TabActionsContext.Provider>
  )
}
