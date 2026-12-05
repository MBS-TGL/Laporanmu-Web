import { Tabs } from 'antd'
import dayjs from 'dayjs'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../shared/components/PageHeader'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { useClassesBrief } from '../students/hooks'
import { ReportFiltersBar } from './components/ReportFilters'
import { SummaryTab } from './tabs/SummaryTab'
import { ExportTab } from './tabs/ExportTab'
import { AnalyticsTab } from './tabs/AnalyticsTab'
import type { ReportFilters } from './types'

export function ReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { tab, setTab } = useUrlTab('summary', { keys: ['summary', 'export', 'analytics'] })
  const classesQuery = useClassesBrief()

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
        <Tabs
          activeKey={tab}
          onChange={setTab}
          items={[
            { key: 'summary', label: 'Rekap', children: <SummaryTab filters={filters} /> },
            { key: 'analytics', label: 'Analitik', children: <AnalyticsTab /> },
            { key: 'export', label: 'Ekspor', children: <ExportTab filters={filters} /> },
          ]}
        />
      </ShellItem>
    </ShellStagger>
  )
}
