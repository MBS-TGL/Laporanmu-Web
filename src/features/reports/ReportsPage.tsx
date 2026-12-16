import { lazy, Suspense, useState } from 'react'
import dayjs from 'dayjs'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { useClassesBrief } from '../students/hooks'
import { ReportFiltersBar } from './components/ReportFilters'
import { SummaryTab } from './tabs/SummaryTab'
import { ExportTab } from './tabs/ExportTab'
import type { ReportFilters } from './types'

// Tab Analitik membawa recharts (~91 KB gz) — dimuat hanya saat tab dibuka.
const AnalyticsTab = lazy(() =>
  import('./tabs/AnalyticsTab').then((m) => ({ default: m.AnalyticsTab })),
)

const TAB_ITEMS = [
  { key: 'summary', label: 'Rekap' },
  { key: 'analytics', label: 'Analitik' },
  { key: 'export', label: 'Ekspor' },
]

function TabFallback() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }} aria-label="Memuat">
      <span className="route-spinner" />
    </div>
  )
}

export function ReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { tab, setTab } = useUrlTab('summary', { keys: TAB_ITEMS.map((item) => item.key) })
  const classesQuery = useClassesBrief()
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])

  const defaultFrom = dayjs().startOf('month').format('YYYY-MM-DD')
  const defaultTo = dayjs().endOf('month').format('YYYY-MM-DD')
  const from = searchParams.get('from') ?? defaultFrom
  const to = searchParams.get('to') ?? defaultTo
  const classIds = (searchParams.get('class') ?? '').split(',').filter(Boolean)

  const filters: ReportFilters = { from, to, classIds }

  const setFilters = (next: ReportFilters) => {
    const params = new URLSearchParams(searchParams)
    params.set('from', next.from)
    params.set('to', next.to)
    if (next.classIds.length > 0) params.set('class', next.classIds.join(','))
    else params.delete('class')
    setSearchParams(params, { replace: true, preventScrollReset: true })
  }

  return (
    <ShellStagger>
      <ShellItem>
        <PageHeader
          title="Laporan"
          subtitle="Rekap periodik, analitik tahunan, dan ekspor data per kelas"
        />
      </ShellItem>

      <ShellItem>
        <TabBar
          variant="underline"
          idPrefix="reports"
          label="Bagian laporan"
          items={TAB_ITEMS.map((item) => ({
            key: item.key,
            label: item.label,
            panelId: `reports-panel-${item.key}`,
          }))}
          value={tab}
          onChange={setTab}
        />
      </ShellItem>

      {tab !== 'analytics' && (
        <ShellItem>
          <ReportFiltersBar
            filters={filters}
            classOptions={(classesQuery.data ?? []).map((item) => ({
              value: item.id,
              label: item.name,
            }))}
            onChange={setFilters}
          />
        </ShellItem>
      )}

      <ShellItem>
        {TAB_ITEMS.filter((item) => item.key === tab || visited.includes(item.key)).map((item) => (
          <div
            key={item.key}
            role="tabpanel"
            id={`reports-panel-${item.key}`}
            aria-labelledby={`reports-tab-${item.key}`}
            hidden={item.key !== tab}
            tabIndex={0}
          >
            {item.key === 'summary' ? (
              <SummaryTab filters={filters} />
            ) : item.key === 'analytics' ? (
              <Suspense fallback={<TabFallback />}>
                <AnalyticsTab />
              </Suspense>
            ) : (
              <ExportTab filters={filters} />
            )}
          </div>
        ))}
      </ShellItem>
    </ShellStagger>
  )
}
