import { useMemo, useState } from 'react'
import { Tabs } from 'antd'
import { useSearchParams } from 'react-router-dom'
import { usePermissions } from '../../shared/hooks/useProfile'
import { useKaihHabits, useKaihItems } from './hooks'
import { KAIH_HABITS } from './kaih'
import { KaihRecapTab } from './components/KaihRecapTab'
import { KaihInputTab } from './components/KaihInputTab'
import { KaihMasterTab } from './components/KaihMasterTab'
import { KaihDetailDrawer } from './components/KaihDetailDrawer'
import type { KaihRecapRow } from './api'

const SUB_KEYS = ['rekap', 'input', 'master'] as const
type SubKey = (typeof SUB_KEYS)[number]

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

  const habits = useMemo(
    () => (habitsQuery.data && habitsQuery.data.length > 0 ? habitsQuery.data : KAIH_HABITS),
    [habitsQuery.data],
  )
  const items = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data])

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <Tabs
        activeKey={sub}
        onChange={setSub}
        items={[
          {
            key: 'rekap',
            label: 'Rekap',
            children: (
              <KaihRecapTab
                active={sub === 'rekap'}
                onOpenDetail={(row, range) => {
                  setDetail(row)
                  setDetailRange(range)
                }}
              />
            ),
          },
          {
            key: 'input',
            label: 'Input Harian',
            children: (
              <KaihInputTab
                active={sub === 'input'}
                habits={habits}
                items={items}
                loading={habitsQuery.isPending || itemsQuery.isPending}
                disabled={!canWrite}
              />
            ),
          },
          {
            key: 'master',
            label: 'Master',
            children: <KaihMasterTab habits={habits} canWrite={canWrite} />,
          },
        ]}
      />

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
