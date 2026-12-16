import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { ShellStagger, ShellItem } from '../../shared/components/ShellMotion'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { ObligationsTab } from './tabs/ObligationsTab'
import { PaymentsTab } from './tabs/PaymentsTab'
import { CoopTab } from './components/CoopTab'
import { ZisTab } from './components/ZisTab'
import { RkasTab } from './components/RkasTab'
import { ExpensesTab } from './components/ExpensesTab'
import { CashTab } from './components/CashTab'

const TABS = [
  { key: 'obligations', label: 'Kewajiban' },
  { key: 'payments', label: 'Pembayaran' },
  { key: 'cash', label: 'Kas' },
  { key: 'expenses', label: 'Pengeluaran' },
  { key: 'coop', label: 'Koperasi' },
  { key: 'zis', label: 'ZIS' },
  { key: 'rkas', label: 'RKAS' },
]

const GROUPS: { key: string; label: string; subs: string[] }[] = [
  { key: 'billing', label: 'Tagihan', subs: ['obligations', 'payments'] },
  { key: 'treasury', label: 'Kas & Anggaran', subs: ['cash', 'expenses', 'rkas'] },
  { key: 'units', label: 'Unit & Sosial', subs: ['coop', 'zis'] },
]

const TAB_META: Record<string, { subtitle: string }> = {
  obligations: { subtitle: 'Komponen biaya dan tagihan santri' },
  payments: { subtitle: 'Riwayat pembayaran tagihan dan rekonsiliasi' },
  cash: { subtitle: 'Ringkasan uang masuk dan keluar dari semua sumber' },
  expenses: { subtitle: 'Gaji, pengadaan, dan perawatan sebagai pengeluaran operasional' },
  coop: { subtitle: 'Produk dan penjualan koperasi sekolah' },
  zis: { subtitle: 'Penerimaan zakat, infak, dan sedekah' },
  rkas: { subtitle: 'Rencana dan realisasi anggaran sekolah' },
}

/** Halaman Keuangan — 1 route bertab `?tab=`. */
export function FinancePage() {
  const { tab, setTab } = useUrlTab('obligations', { keys: TABS.map((item) => item.key) })
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const group = GROUPS.find((item) => item.subs.includes(tab)) ?? GROUPS[0]
  const [visitedTabs, setVisitedTabs] = useState<string[]>([tab])
  if (!visitedTabs.includes(tab)) setVisitedTabs([...visitedTabs, tab])

  // Tunggakan kini filter di Kewajiban, bukan tab sendiri. Tautan lama
  // `?tab=arrears` dialihkan sambil membawa pencarian dan halaman.
  useEffect(() => {
    if (searchParams.get('tab') !== 'arrears') return
    const next = new URLSearchParams(searchParams)
    next.set('tab', 'obligations')
    const legacyStatus = next.get('status')
    next.set('sstatus', legacyStatus === 'belum' || legacyStatus === 'kurang' ? legacyStatus : 'tunggakan')
    next.delete('status')
    const legacySearch = next.get('q')
    if (legacySearch) {
      next.set('qq', legacySearch)
      next.delete('q')
    }
    const legacyPage = next.get('hal')
    if (legacyPage) {
      next.set('shal', legacyPage)
      next.delete('hal')
    }
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const renderTab = (key: string) => {
    switch (key) {
      case 'payments':
        return <PaymentsTab active={tab === 'payments'} />
      case 'cash':
        return <CashTab />
      case 'expenses':
        return <ExpensesTab />
      case 'coop':
        return <CoopTab />
      case 'zis':
        return <ZisTab />
      case 'rkas':
        return <RkasTab />
      default:
        return <ObligationsTab active={tab === 'obligations'} />
    }
  }

  const panelId = (key: string) => `finance-panel-${key}`

  return (
    <ShellStagger>
      <TabActionsContext.Provider value={actionsHost}>
        <ShellItem>
          <PageHeader
            title="Keuangan"
            subtitle={TAB_META[tab]?.subtitle ?? TAB_META.obligations.subtitle}
            extra={<div ref={setActionsHost} style={{ display: 'flex', alignItems: 'center' }} />}
          />
        </ShellItem>
        <ShellItem>
          <TabBar
            variant="underline"
            idPrefix="finance"
            label="Bagian keuangan"
            items={GROUPS.map((item) => ({
              key: item.key,
              label: item.label,
              panelId: panelId(item.subs[0]),
            }))}
            value={group.key}
            onChange={(groupKey) => {
              const target = GROUPS.find((item) => item.key === groupKey)
              if (target) setTab(target.subs[0])
            }}
          />
          {group.subs.length > 1 && (
            <TabBar
              variant="pill"
              idPrefix={`finance-${group.key}`}
              label={`Bagian ${group.label}`}
              items={group.subs.map((key) => ({
                key,
                label: TABS.find((item) => item.key === key)?.label ?? key,
                panelId: panelId(key),
              }))}
              value={tab}
              onChange={setTab}
            />
          )}
          {group.subs
            .filter((key) => key === tab || visitedTabs.includes(key))
            .map((key) => (
              <div
                key={key}
                role="tabpanel"
                id={panelId(key)}
                aria-labelledby={
                  group.subs.length > 1
                    ? `finance-${group.key}-tab-${key}`
                    : `finance-tab-${group.key}`
                }
                hidden={key !== tab}
                tabIndex={0}
              >
                {renderTab(key)}
              </div>
            ))}
        </ShellItem>
      </TabActionsContext.Provider>
    </ShellStagger>
  )
}
