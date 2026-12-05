import { Tabs } from 'antd'
import { PageHeader } from '../../shared/components/PageHeader'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { ProfileTab } from './tabs/ProfileTab'
import { SecurityTab } from './tabs/SecurityTab'

const TAB_KEYS = ['profile', 'security'] as const

export function AccountPage() {
  const { tab, setTab } = useUrlTab('profile', { keys: TAB_KEYS })

  return (
    <div>
      <PageHeader title="Akun Saya" subtitle="Profil dan keamanan akun staf" />
      <Tabs
        activeKey={tab}
        onChange={setTab}
        items={[
          { key: 'profile', label: 'Profil', children: <ProfileTab /> },
          { key: 'security', label: 'Keamanan', children: <SecurityTab /> },
        ]}
      />
    </div>
  )
}
