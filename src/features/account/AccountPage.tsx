import { useState } from 'react'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { ProfileTab } from './tabs/ProfileTab'
import { SecurityTab } from './tabs/SecurityTab'

const TAB_KEYS = ['profile', 'security'] as const

const TAB_ITEMS = [
  { key: 'profile', label: 'Profil' },
  { key: 'security', label: 'Keamanan' },
]

export function AccountPage() {
  const { tab, setTab } = useUrlTab('profile', { keys: TAB_KEYS })
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])

  return (
    <div>
      <PageHeader title="Akun Saya" subtitle="Profil dan keamanan akun staf" />
      <TabBar
        variant="underline"
        idPrefix="account"
        label="Bagian akun"
        items={TAB_ITEMS.map((item) => ({
          key: item.key,
          label: item.label,
          panelId: `account-panel-${item.key}`,
        }))}
        value={tab}
        onChange={setTab}
      />
      {TAB_ITEMS.filter((item) => item.key === tab || visited.includes(item.key)).map((item) => (
        <div
          key={item.key}
          role="tabpanel"
          id={`account-panel-${item.key}`}
          aria-labelledby={`account-tab-${item.key}`}
          hidden={item.key !== tab}
          tabIndex={0}
        >
          {item.key === 'security' ? <SecurityTab /> : <ProfileTab />}
        </div>
      ))}
    </div>
  )
}
