import { memo, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { TabBar } from '../../shared/components/TabBar'
import { RaporTab as RaporTabRaw } from './tabs/RaporTab'
import { BukuIndukTab as BukuIndukTabRaw, KhsTab as KhsTabRaw, TranscriptTab as TranscriptTabRaw } from './tabs/DocTabs'
import { YudisiumTab as YudisiumTabRaw } from './tabs/YudisiumTab'
import { DimensionsTab as DimensionsTabRaw } from './tabs/DimensionsTab'
import { CocurricularTab as CocurricularTabRaw } from './tabs/CocurricularTab'
import { AssessmentSettingsTab as AssessmentSettingsTabRaw } from './tabs/AssessmentSettingsTab'
import { ActivitiesTab as ActivitiesTabRaw } from './tabs/ActivitiesTab'

// Keep-alive tab: memo mencegah panel tersembunyi render ulang.
const RaporTab = memo(RaporTabRaw)
const BukuIndukTab = memo(BukuIndukTabRaw)
const KhsTab = memo(KhsTabRaw)
const TranscriptTab = memo(TranscriptTabRaw)
const YudisiumTab = memo(YudisiumTabRaw)
const DimensionsTab = memo(DimensionsTabRaw)
const CocurricularTab = memo(CocurricularTabRaw)
const AssessmentSettingsTab = memo(AssessmentSettingsTabRaw)
const ActivitiesTab = memo(ActivitiesTabRaw)
import {
  DOC_GROUPS,
  DOC_TAB_KEYS,
  DOC_TAB_META,
  isDocTabKey,
  type DocTabKey,
} from './docTabs'

/** Pusat Dokumen (P4): nilai, buku induk, yudisium, dan kokurikuler dalam satu route (?tab=). */
export function DocumentsPage() {
  const { tab, setTab } = useUrlTab('report-card', {
    keys: DOC_TAB_KEYS,
    legacy: { rapor: 'report-card', 'buku-induk': 'register', yudisium: 'clearance' },
  })
  const meta = DOC_TAB_META[tab as DocTabKey] ?? DOC_TAB_META['report-card']
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)

  const group = DOC_GROUPS.find((item) => (item.subs as readonly string[]).includes(tab)) ?? DOC_GROUPS[0]

  // Nama grup di URL (mis. ?tab=grades) ditulis ulang ke sub pertamanya, sekali,
  // dengan replace — pola AdminPage. Tautan lama tetap mendarat di dokumen nyata.
  const [searchParams, setSearchParams] = useSearchParams()
  const rawParam = searchParams.get('tab')
  useEffect(() => {
    const owner = DOC_GROUPS.find((item) => item.key === rawParam)
    if (!owner) return
    const next = new URLSearchParams(searchParams)
    next.set('tab', owner.subs[0])
    setSearchParams(next, { replace: true, preventScrollReset: true })
  }, [rawParam, searchParams, setSearchParams])

  // Sub yang pernah dibuka tetap ter-mount agar query dan state lokal tidak
  // diulang saat berpindah pill (pola AdminPage).
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])

  const panelId = (key: string) => `doc-panel-${key}`

  const renderTab = (key: DocTabKey) => {
    switch (key) {
      case 'report-card':
        return <RaporTab />
      case 'khs':
        return <KhsTab />
      case 'transcript':
        return <TranscriptTab />
      case 'register':
        return <BukuIndukTab />
      case 'dimensions':
        return <DimensionsTab active={tab === 'dimensions'} />
      case 'assessment-settings':
        return <AssessmentSettingsTab active={tab === 'assessment-settings'} />
      case 'activities':
        return <ActivitiesTab active={tab === 'activities'} />
      case 'cocurricular':
        return <CocurricularTab active={tab === 'cocurricular'} />
      default:
        return <YudisiumTab />
    }
  }

  const mounted = group.subs.filter((key) => key === tab || visited.includes(key))
  const showPills = group.subs.length > 1

  return (
    <TabActionsContext.Provider value={actionsHost}>
      <ShellStagger>
        <ShellItem>
          <PageHeader
            title="Dokumen Akademik"
            subtitle={meta.subtitle}
            extra={<div ref={setActionsHost} style={{ display: 'flex', alignItems: 'center' }} />}
          />
        </ShellItem>
        <ShellItem>
          <TabBar
            variant="underline"
            idPrefix="doc"
            label="Bagian dokumen"
            items={DOC_GROUPS.map((item) => ({
              key: item.key,
              label: item.label,
              panelId: panelId(item.subs[0]),
            }))}
            value={group.key}
            onChange={(groupKey) => {
              const target = DOC_GROUPS.find((item) => item.key === groupKey)
              if (target && isDocTabKey(target.subs[0])) setTab(target.subs[0])
            }}
          />
          {showPills && (
            <TabBar
              variant="pill"
              idPrefix={`doc-${group.key}`}
              label={`Bagian ${group.label}`}
              items={group.subs.map((key) => ({
                key,
                label: DOC_TAB_META[key].title,
                panelId: panelId(key),
              }))}
              value={tab}
              onChange={(key) => {
                if (isDocTabKey(key)) setTab(key)
              }}
            />
          )}
          {mounted.map((key) => {
            const isActive = key === tab
            return (
              <div
                key={key}
                role="tabpanel"
                id={panelId(key)}
                aria-labelledby={showPills ? `doc-${group.key}-tab-${key}` : `doc-tab-${group.key}`}
                hidden={!isActive}
                tabIndex={0}
              >
                {renderTab(key)}
              </div>
            )
          })}
        </ShellItem>
      </ShellStagger>
    </TabActionsContext.Provider>
  )
}
