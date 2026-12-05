import { useState } from 'react'
import { Tabs } from 'antd'
import { PageHeader } from '../../shared/components/PageHeader'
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
            <Tabs
              activeKey={tab}
              onChange={setTab}
              items={TAB_KEYS.map((key) => ({
                key,
                label: TAB_META[key].label,
                children:
                  key === 'letters' ? (
                    <LettersTab active={tab === 'letters'} />
                  ) : (
                    <NumberingTab active={tab === 'numbering'} />
                  ),
              }))}
            />
          </ShellItem>
        </ShellStagger>
      </TabActionsContext.Provider>
    </div>
  )
}
