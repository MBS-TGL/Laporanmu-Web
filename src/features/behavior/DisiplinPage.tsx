import { useMemo, useState } from 'react'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { TabBar } from '../../shared/components/TabBar'
import { RulesPage } from './RulesPage'
import { ReportsPage } from './ReportsPage'
import { SuspensionPage } from '../suspension/SuspensionPage'

const DISIPLIN_TAB_ITEMS = [
  { key: 'notes', label: 'Catatan' },
  { key: 'rules', label: 'Aturan' },
  { key: 'suspension', label: 'Skorsing' },
]

/**
 * Dua tingkat: pelaksanaan disiplin vs konfigurasi aturan. "Aturan" adalah
 * referensi yang jarang diubah, sementara Catatan & Skorsing adalah pekerjaan
 * harian. Menaruhnya sejajar membuat tiga tab terasa sederajat
 * (docs/UI-PATTERN.md §1a). Key `?tab=` tetap key sub.
 *
 * Label grup "Catatan & Sanksi" dipilih, bukan "Pelanggaran": tab Catatan juga
 * memuat prestasi (poin positif), jadi "Pelanggaran" akan menyesatkan.
 */
const DISIPLIN_GROUPS: { key: string; label: string; subs: string[] }[] = [
  { key: 'violations', label: 'Catatan & Sanksi', subs: ['notes', 'suspension'] },
  { key: 'policy', label: 'Aturan', subs: ['rules'] },
]

const TAB_SUBTITLE: Record<string, string> = {
  notes: 'Riwayat pelanggaran dan prestasi santri',
  rules: 'Daftar pelanggaran, prestasi, dan bobot poin',
  suspension: 'Skorsing dan pembinaan bersama wali',
}

/**
 * Halaman Poin & Disiplin — satu route untuk domain disiplin (pola ?tab=,
 * lihat SKILLS.md §Skill 2): catatan, aturan, dan skorsing.
 * Detail skorsing dibuka sebagai drawer dari tab Skorsing.
 */
export function DisiplinPage() {
  const { tab, setTab } = useUrlTab('notes', {
    legacy: { catatan: 'notes', aturan: 'rules', skorsing: 'suspension' },
  })
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)

  const groups = useMemo(() => DISIPLIN_GROUPS, [])
  const group = groups.find((item) => item.subs.includes(tab)) ?? groups[0]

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

  const mounted = group.subs.filter((key) => key === tab || visited.includes(key))
  const showPills = group.subs.length > 1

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
            items={groups.map((item) => ({
              key: item.key,
              label: item.label,
              panelId: panelId(item.subs[0]),
            }))}
            value={group.key}
            onChange={(groupKey) => {
              const target = groups.find((item) => item.key === groupKey)
              if (target) setTab(target.subs[0])
            }}
          />
          {showPills && (
            <TabBar
              variant="pill"
              idPrefix={`discipline-${group.key}`}
              label={`Bagian ${group.label}`}
              items={group.subs.map((key) => ({
                key,
                label: DISIPLIN_TAB_ITEMS.find((item) => item.key === key)?.label ?? key,
                panelId: panelId(key),
              }))}
              value={tab}
              onChange={setTab}
            />
          )}
          {mounted.map((key) => {
            const isActive = key === tab
            return (
              <div
                key={key}
                role="tabpanel"
                id={panelId(key)}
                aria-labelledby={
                  showPills ? `discipline-${group.key}-tab-${key}` : `discipline-tab-${group.key}`
                }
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
