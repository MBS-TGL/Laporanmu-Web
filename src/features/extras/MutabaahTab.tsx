import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { usePermissions } from '../../shared/hooks/useProfile'
import { TabBar } from '../../shared/components/TabBar'
import { useKaihHabits, useKaihItems } from './hooks'
import { KAIH_HABITS } from './kaih'
import { KaihRecapTab } from './components/KaihRecapTab'
import { KaihInputTab } from './components/KaihInputTab'
import { KaihMasterTab } from './components/KaihMasterTab'
import { KaihDetailDrawer } from './components/KaihDetailDrawer'
import type { KaihRecapRow } from './api'

const SUB_KEYS = ['rekap', 'input', 'master'] as const
type SubKey = (typeof SUB_KEYS)[number]

const SUB_ITEMS: { key: SubKey; label: string }[] = [
  { key: 'rekap', label: 'Rekap' },
  { key: 'input', label: 'Input Harian' },
  { key: 'master', label: 'Master' },
]

function useSubTab(): [SubKey, (key: string) => void] {
  const [params, setParams] = useSearchParams()
  const raw = params.get('sub')
  const sub: SubKey = (SUB_KEYS as readonly string[]).includes(raw ?? '') ? (raw as SubKey) : 'rekap'
  const setSub = (key: string) => {
    const next = new URLSearchParams(params)
    if (key === 'rekap') next.delete('sub')
    else next.set('sub', key)
    setParams(next, { preventScrollReset: true })
  }
  return [sub, setSub]
}

/**
 * Tab 7 KAIH di halaman Ibadah. Tiga sub-tab: rekap (default), input harian,
 * dan master subkegiatan. Tetap satu route `/worship?tab=mutabaah`.
 */
export function MutabaahTab() {
  const [sub, setSub] = useSubTab()
  const { canWrite } = usePermissions()
  const habitsQuery = useKaihHabits()
  const itemsQuery = useKaihItems()

  const [detail, setDetail] = useState<KaihRecapRow | null>(null)
  const [detailRange, setDetailRange] = useState({ from: '', to: '' })
  const [visited, setVisited] = useState<SubKey[]>([sub])
  if (!visited.includes(sub)) setVisited([...visited, sub])

  const habits = useMemo(
    () => (habitsQuery.data && habitsQuery.data.length > 0 ? habitsQuery.data : KAIH_HABITS),
    [habitsQuery.data],
  )
  const items = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data])

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <TabBar
        variant="pill"
        idPrefix="mutabaah"
        label="Bagian 7 KAIH"
        items={SUB_ITEMS.map((item) => ({
          key: item.key,
          label: item.label,
          panelId: `mutabaah-panel-${item.key}`,
        }))}
        value={sub}
        onChange={setSub}
      />
      {SUB_ITEMS.filter((item) => item.key === sub || visited.includes(item.key)).map((item) => (
        <div
          key={item.key}
          role="tabpanel"
          id={`mutabaah-panel-${item.key}`}
          aria-labelledby={`mutabaah-tab-${item.key}`}
          hidden={item.key !== sub}
          tabIndex={0}
        >
          {item.key === 'rekap' ? (
            <KaihRecapTab
              active={sub === 'rekap'}
              onOpenDetail={(row, range) => {
                setDetail(row)
                setDetailRange(range)
              }}
            />
          ) : item.key === 'input' ? (
            <KaihInputTab
              active={sub === 'input'}
              habits={habits}
              items={items}
              loading={habitsQuery.isPending || itemsQuery.isPending}
              disabled={!canWrite}
            />
          ) : (
            <KaihMasterTab habits={habits} canWrite={canWrite} />
          )}
        </div>
      ))}

      <KaihDetailDrawer
        open={detail !== null}
        row={detail}
        from={detailRange.from}
        to={detailRange.to}
        onClose={() => setDetail(null)}
      />
    </div>
  )
}
