import { lazy, memo, Suspense, useState } from 'react'
import { LoadingBlock } from '../../shared/components/LoadingBlock'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { TabBar } from '../../shared/components/TabBar'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { useUrlTab } from '../../shared/hooks/useUrlTab'

const DimensionsTab = memo(
  lazy(() => import('../documents/tabs/DimensionsTab').then((m) => ({ default: m.DimensionsTab }))),
)
const ActivitiesTab = memo(
  lazy(() => import('../documents/tabs/ActivitiesTab').then((m) => ({ default: m.ActivitiesTab }))),
)
const CocurricularTab = memo(
  lazy(() =>
    import('../documents/tabs/CocurricularTab').then((m) => ({ default: m.CocurricularTab })),
  ),
)
const AssessmentSettingsTab = memo(
  lazy(() =>
    import('../documents/tabs/AssessmentSettingsTab').then((m) => ({
      default: m.AssessmentSettingsTab,
    })),
  ),
)

const TABS = [
  {
    key: 'dimensions',
    label: 'Profil Lulusan',
    subtitle: 'Dimensi Profil Lulusan untuk penilaian kokurikuler',
  },
  {
    key: 'activities',
    label: 'Kegiatan',
    subtitle: 'Jurnal kegiatan kokurikuler per semester',
  },
  {
    key: 'cocurricular',
    label: 'Nilai Kokurikuler',
    subtitle: 'Predikat dan deskripsi kokurikuler per santri',
  },
  {
    key: 'assessment-settings',
    label: 'Pengaturan Nilai',
    subtitle: 'Cara pencatatan nilai kokurikuler',
  },
] as const

type CocurricularTabKey = (typeof TABS)[number]['key']

const TAB_KEYS: readonly CocurricularTabKey[] = TABS.map((tab) => tab.key)

const panelId = (key: string) => `cocurricular-panel-${key}`

function renderTab(key: CocurricularTabKey, active: boolean) {
  switch (key) {
    case 'dimensions':
      return <DimensionsTab active={active} />
    case 'activities':
      return <ActivitiesTab active={active} />
    case 'assessment-settings':
      return <AssessmentSettingsTab active={active} />
    default:
      return <CocurricularTab active={active} />
  }
}

/** Halaman Kokurikuler: Profil Lulusan, jurnal kegiatan, nilai, dan pengaturan. */
export function CocurricularPage() {
  const { tab, setTab } = useUrlTab('cocurricular', { keys: TAB_KEYS })
  const meta = TABS.find((item) => item.key === tab) ?? TABS[2]
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])

  return (
    <TabActionsContext.Provider value={actionsHost}>
      <ShellStagger>
        <ShellItem>
          <PageHeader
            title="Kokurikuler"
            subtitle={meta.subtitle}
            extra={<div ref={setActionsHost} style={{ display: 'flex', alignItems: 'center' }} />}
          />
        </ShellItem>
        <ShellItem>
          <TabBar
            variant="underline"
            idPrefix="cocurricular"
            label="Bagian kokurikuler"
            items={TABS.map((item) => ({
              key: item.key,
              label: item.label,
              panelId: panelId(item.key),
            }))}
            value={tab}
            onChange={(key) => {
              if ((TAB_KEYS as readonly string[]).includes(key)) {
                setTab(key as CocurricularTabKey)
              }
            }}
          />
          {TABS.filter((item) => item.key === tab || visited.includes(item.key)).map((item) => (
            <div
              key={item.key}
              role="tabpanel"
              id={panelId(item.key)}
              aria-labelledby={`cocurricular-tab-${item.key}`}
              hidden={item.key !== tab}
              tabIndex={0}
            >
              <Suspense fallback={<LoadingBlock minHeight={260} />}>
                {renderTab(item.key, tab === item.key)}
              </Suspense>
            </div>
          ))}
        </ShellItem>
      </ShellStagger>
    </TabActionsContext.Provider>
  )
}
