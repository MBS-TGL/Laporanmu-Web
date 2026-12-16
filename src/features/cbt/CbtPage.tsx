import { useState } from 'react'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { ShellStagger, ShellItem } from '../../shared/components/ShellMotion'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { BankTab } from './tabs/BankTab'
import { ExamsTab } from './tabs/ExamsTab'
import { ResultsTab } from './components/ResultsTab'
import { ExamScheduleTab } from './components/ExamScheduleTab'

const TAB_META: Record<string, { subtitle: string }> = {
  schedule: { subtitle: 'Jadwal ujian: kelas, mapel, ruang, dan pengawas' },
  bank: { subtitle: 'Bank soal per kelas dan mata pelajaran' },
  exams: { subtitle: 'Sesi ujian, pemantauan, dan rekap nilai' },
  results: { subtitle: 'Rekap hasil lintas ujian: peserta, nilai, dan antrean koreksi' },
}

const CBT_TAB_ITEMS = [
  { key: 'bank', label: 'Bank Soal' },
  { key: 'schedule', label: 'Jadwal Ujian' },
  { key: 'exams', label: 'Sesi Ujian' },
  { key: 'results', label: 'Hasil' },
]

/**
 * Halaman CBT (bank soal + sesi ujian) — 1 route bertab `?tab=`.
 * Ujian santri tanpa akun ada di route publik `/cbt/:token`.
 */
export function CbtPage() {
  const { tab, setTab } = useUrlTab('bank', {
    keys: CBT_TAB_ITEMS.map((item) => item.key),
    legacy: { ujian: 'exams' },
  })
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])

  const panelId = (key: string) => `cbt-panel-${key}`

  const renderTab = (key: string) => {
    switch (key) {
      case 'schedule':
        return <ExamScheduleTab />
      case 'exams':
        return <ExamsTab active={tab === 'exams'} />
      case 'results':
        return <ResultsTab />
      default:
        return <BankTab active={tab === 'bank'} />
    }
  }

  return (
    <ShellStagger>
      <TabActionsContext.Provider value={actionsHost}>
        <ShellItem>
          <PageHeader
            title="CBT"
            subtitle={TAB_META[tab]?.subtitle ?? TAB_META.bank.subtitle}
            extra={<div ref={setActionsHost} style={{ display: 'flex', alignItems: 'center' }} />}
          />
        </ShellItem>
        <ShellItem>
          <TabBar
            variant="underline"
            idPrefix="cbt"
            label="Bagian CBT"
            items={CBT_TAB_ITEMS.map((item) => ({
              key: item.key,
              label: item.label,
              panelId: panelId(item.key),
            }))}
            value={tab}
            onChange={setTab}
          />
          {CBT_TAB_ITEMS.filter((item) => item.key === tab || visited.includes(item.key)).map(
            (item) => {
              const isActive = item.key === tab
              return (
                <div
                  key={item.key}
                  role="tabpanel"
                  id={panelId(item.key)}
                  aria-labelledby={`cbt-tab-${item.key}`}
                  hidden={!isActive}
                  tabIndex={0}
                >
                  {renderTab(item.key)}
                </div>
              )
            },
          )}
        </ShellItem>
      </TabActionsContext.Provider>
    </ShellStagger>
  )
}
