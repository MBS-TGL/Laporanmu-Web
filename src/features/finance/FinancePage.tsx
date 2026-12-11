import { useEffect, useState } from 'react'
import { Tabs } from 'antd'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../shared/components/PageHeader'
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

const TAB_META: Record<string, { subtitle: string }> = {
  obligations: { subtitle: 'Komponen biaya dan tagihan santri' },
  payments: { subtitle: 'Riwayat pembayaran tagihan dan rekonsiliasi' },
  cash: { subtitle: 'Ringkasan uang masuk dan keluar dari semua sumber' },
  expenses: { subtitle: 'Gaji, pengadaan, dan perawatan sebagai pengeluaran operasional' },
  coop: { subtitle: 'Produk dan penjualan koperasi sekolah' },
  zis: { subtitle: 'Penerimaan zakat, infak, dan sedekah' },
  rkas: { subtitle: 'Rencana dan realisasi anggaran sekolah' },
}

/** Halaman Biaya & Tagihan — 1 route bertab `?tab=`. */
export function FinancePage() {
  const { tab, setTab } = useUrlTab('obligations', { keys: TABS.map((item) => item.key) })
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()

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

  return (
    <ShellStagger>
      <TabActionsContext.Provider value={actionsHost}>
        <ShellItem>
          <PageHeader
            title="Biaya & Tagihan"
            subtitle={TAB_META[tab]?.subtitle ?? TAB_META.obligations.subtitle}
            extra={<div ref={setActionsHost} style={{ display: 'flex', alignItems: 'center' }} />}
          />
        </ShellItem>
        <ShellItem>
          <Tabs
            activeKey={tab}
            onChange={setTab}
            items={[
              { key: 'obligations', label: 'Kewajiban', children: <ObligationsTab active={tab === 'obligations'} /> },
              { key: 'payments', label: 'Pembayaran', children: <PaymentsTab active={tab === 'payments'} /> },
              { key: 'cash', label: 'Kas', children: <CashTab /> },
              { key: 'expenses', label: 'Pengeluaran', children: <ExpensesTab /> },
              { key: 'coop', label: 'Koperasi', children: <CoopTab /> },
              { key: 'zis', label: 'ZIS', children: <ZisTab /> },
              { key: 'rkas', label: 'RKAS', children: <RkasTab /> },
            ]}
          />
        </ShellItem>
      </TabActionsContext.Provider>
    </ShellStagger>
  )
}
