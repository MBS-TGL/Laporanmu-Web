import { useState } from 'react'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { LettersTab } from './tabs/LettersTab'
import { NumberingTab } from './tabs/NumberingTab'

const TAB_META = {
  letters: {
    label: 'Arsip Surat',
    subtitle: 'Satu arsip untuk surat keluar dan surat masuk',
  },
  numbering: {
    label: 'Penomoran',
    subtitle: 'Aturan format nomor surat per kelompok',
  },
} as const

const TAB_KEYS = ['letters', 'numbering'] as const

/**
 * Persuratan: satu arsip surat untuk semua jenis (BK, kedinasan, akademik,
 * umum). Tab surat BK di Bimbingan Konseling diarahkan ke sini, sehingga
 * tidak pernah ada dua daftar surat yang bisa berbeda isi.
 */
export function OfficePage() {
  const { tab, setTab } = useUrlTab('letters', { keys: TAB_KEYS })
  const meta = TAB_META[tab as keyof typeof TAB_META] ?? TAB_META.letters
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])

  return (
    <div>
      <TabActionsContext.Provider value={actionsHost}>
        <ShellStagger>
          <ShellItem>
            <PageHeader
              title="Persuratan"
              subtitle={meta.subtitle}
              extra={
                <div
                  ref={setActionsHost}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
                />
              }
            />
          </ShellItem>
          <ShellItem>
            <TabBar
              variant="underline"
              idPrefix="office"
              label="Bagian persuratan"
              items={TAB_KEYS.map((key) => ({
                key,
                label: TAB_META[key].label,
                panelId: `office-panel-${key}`,
              }))}
              value={tab}
              onChange={setTab}
            />
            {TAB_KEYS.filter((key) => key === tab || visited.includes(key)).map((key) => (
              <div
                key={key}
                role="tabpanel"
                id={`office-panel-${key}`}
                aria-labelledby={`office-tab-${key}`}
                hidden={key !== tab}
                tabIndex={0}
              >
                {key === 'letters' ? (
                  <LettersTab active={tab === 'letters'} />
                ) : (
                  <NumberingTab active={tab === 'numbering'} />
                )}
              </div>
            ))}
          </ShellItem>
        </ShellStagger>
      </TabActionsContext.Provider>
    </div>
  )
}
