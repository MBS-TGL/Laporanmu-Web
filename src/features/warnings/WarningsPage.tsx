import { useState } from 'react'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { WarningsListTab } from './tabs/WarningsListTab'
import { RiskAnalyticsTab } from './tabs/RiskAnalyticsTab'

const TAB_ITEMS = [
  { key: 'warnings', label: 'Peringatan' },
  { key: 'analytics', label: 'Analitik Risiko' },
] as const

type TabKey = (typeof TAB_ITEMS)[number]['key']

const TAB_META: Record<TabKey, { subtitle: string }> = {
  warnings: {
    subtitle: 'Santri yang perlu perhatian dari absensi, poin, nilai, kesehatan, dan izin',
  },
  analytics: {
    subtitle: 'Tren sinyal risiko, sebaran kelas, dan alasan yang paling sering terpicu',
  },
}

const TAB_KEYS = TAB_ITEMS.map((item) => item.key)

export function WarningsPage() {
  const { tab, setTab } = useUrlTab('warnings', { keys: TAB_KEYS })
  const activeTab = (tab as TabKey) ?? 'warnings'
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)
  const [visited, setVisited] = useState<string[]>([activeTab])
  if (!visited.includes(activeTab)) setVisited([...visited, activeTab])

  return (
    <TabActionsContext.Provider value={actionsHost}>
      <PageHeader
        title="Peringatan Dini"
        subtitle={TAB_META[activeTab].subtitle}
        extra={<div ref={setActionsHost} style={{ display: 'flex', alignItems: 'center' }} />}
      />

      <TabBar
        variant="underline"
        idPrefix="warnings"
        label="Bagian peringatan dini"
        items={TAB_ITEMS.map((item) => ({
          key: item.key,
          label: item.label,
          panelId: `warnings-panel-${item.key}`,
        }))}
        value={activeTab}
        onChange={(key) => setTab(key)}
      />

      {visited.map((key) => (
        <div
          key={key}
          role="tabpanel"
          id={`warnings-panel-${key}`}
          aria-labelledby={`warnings-tab-${key}`}
          hidden={key !== activeTab}
          tabIndex={0}
        >
          {key === 'analytics' ? (
            <RiskAnalyticsTab active={activeTab === 'analytics'} />
          ) : (
            <WarningsListTab active={activeTab === 'warnings'} />
          )}
        </div>
      ))}
    </TabActionsContext.Provider>
  )
}
