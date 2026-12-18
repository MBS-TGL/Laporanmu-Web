import { lazy, Suspense, useState } from 'react'
import { LoadingBlock } from '../../shared/components/LoadingBlock'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { AdmissionsListTab } from './tabs/AdmissionsListTab'

const SelectionTab = lazy(() =>
  import('./tabs/SelectionTab').then((m) => ({ default: m.SelectionTab })),
)
const RecheckTab = lazy(() => import('./tabs/RecheckTab').then((m) => ({ default: m.RecheckTab })))
const AnnouncementTab = lazy(() =>
  import('./tabs/AnnouncementTab').then((m) => ({ default: m.AnnouncementTab })),
)

const TAB_ITEMS = [
  { key: 'inbox', label: 'Kotak Masuk' },
  { key: 'archive', label: 'Arsip' },
  { key: 'selection', label: 'Tes Seleksi' },
  { key: 'recheck', label: 'Daftar Ulang' },
  { key: 'announcement', label: 'Pengumuman' },
] as const

type TabKey = (typeof TAB_ITEMS)[number]['key']

const TAB_KEYS = TAB_ITEMS.map((item) => item.key)

const TAB_META: Record<TabKey, { subtitle: string }> = {
  inbox: { subtitle: 'Pendaftar baru, seleksi, dan konversi menjadi santri' },
  archive: { subtitle: 'Pendaftar yang sudah diarsipkan dan bisa dipulihkan' },
  selection: { subtitle: 'Jadwal tes tulis, kehadiran, skor wawancara, dan peringkat seleksi' },
  recheck: { subtitle: 'Kelengkapan berkas, status administrasi, dan konversi ke santri' },
  announcement: { subtitle: 'Hasil seleksi per gelombang dan pengumuman wali' },
}

export function AdmissionsPage() {
  const { tab, setTab } = useUrlTab('inbox', { keys: TAB_KEYS })
  const activeTab = (tab as TabKey) ?? 'inbox'
  const [visited, setVisited] = useState<string[]>([activeTab])
  if (!visited.includes(activeTab)) setVisited([...visited, activeTab])

  const renderTab = (key: string) => {
    switch (key) {
      case 'archive':
        return <AdmissionsListTab archived />
      case 'selection':
        return (
          <Suspense fallback={<LoadingBlock minHeight={240} />}>
            <SelectionTab />
          </Suspense>
        )
      case 'recheck':
        return (
          <Suspense fallback={<LoadingBlock minHeight={240} />}>
            <RecheckTab />
          </Suspense>
        )
      case 'announcement':
        return (
          <Suspense fallback={<LoadingBlock minHeight={240} />}>
            <AnnouncementTab />
          </Suspense>
        )
      default:
        return <AdmissionsListTab archived={false} />
    }
  }

  return (
    <div>
      <PageHeader title="PPDB" subtitle={TAB_META[activeTab].subtitle} />

      <TabBar
        variant="underline"
        idPrefix="admissions"
        label="Bagian PPDB"
        items={TAB_ITEMS.map((item) => ({
          key: item.key,
          label: item.label,
          panelId: `admissions-panel-${item.key}`,
        }))}
        value={activeTab}
        onChange={(key) => setTab(key)}
      />

      {visited.map((key) => (
        <div
          key={key}
          role="tabpanel"
          id={`admissions-panel-${key}`}
          aria-labelledby={`admissions-tab-${key}`}
          hidden={key !== activeTab}
          tabIndex={0}
        >
          {renderTab(key)}
        </div>
      ))}
    </div>
  )
}
