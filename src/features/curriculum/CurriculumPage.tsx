import { useState } from 'react'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { DocsTab } from './components/DocsTab'
import { SupervisionsTab } from './components/SupervisionsTab'
import { MaterialsTab } from './components/MaterialsTab'
import { SubmissionsTab } from './components/SubmissionsTab'

const TAB_META: Record<string, { subtitle: string }> = {
  docs: { subtitle: 'Silabus, ATP, dan modul ajar per mata pelajaran' },
  supervisions: { subtitle: 'Jadwal, temuan, dan tindak lanjut supervisi pembelajaran' },
  materials: { subtitle: 'Materi, tugas, dan referensi yang dibagikan ke santri' },
  submissions: { subtitle: 'Tugas yang dikumpulkan santri lewat kode registrasi dan PIN' },
}

const TABS = [
  { key: 'docs', label: 'Dokumen Kurikulum' },
  { key: 'supervisions', label: 'Supervisi' },
  { key: 'materials', label: 'Materi Ajar' },
  { key: 'submissions', label: 'Pengumpulan' },
]

/** Kurikulum: dokumen perangkat ajar dan supervisi pembelajaran (0131). */
export function CurriculumPage() {
  const { tab, setTab } = useUrlTab('docs', { keys: TABS.map((item) => item.key) })
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)
  const meta = TAB_META[tab] ?? TAB_META.docs

  return (
    <TabActionsContext.Provider value={actionsHost}>
      <ShellStagger>
        <ShellItem>
          <PageHeader
            title="Kurikulum"
            subtitle={meta.subtitle}
            extra={<div ref={setActionsHost} style={{ display: 'flex', alignItems: 'center' }} />}
          />
        </ShellItem>
        <ShellItem>
          <TabBar
            variant="underline"
            idPrefix="curriculum"
            label="Bagian kurikulum"
            items={TABS.map((item) => ({ key: item.key, label: item.label }))}
            value={tab}
            onChange={setTab}
          />
          {tab === 'supervisions' ? (
            <SupervisionsTab />
          ) : tab === 'materials' ? (
            <MaterialsTab />
          ) : tab === 'submissions' ? (
            <SubmissionsTab />
          ) : (
            <DocsTab />
          )}
        </ShellItem>
      </ShellStagger>
    </TabActionsContext.Provider>
  )
}
