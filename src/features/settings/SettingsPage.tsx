import { Tabs } from 'antd'
import { PageHeader } from '../../shared/components/PageHeader'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { useRbac } from '../../shared/rbac/useRbac'
import { NotificationsTab } from './tabs/NotificationsTab'
import { KasPinTab } from './tabs/KasPinTab'

export function SettingsPage() {
  const { can } = useRbac()
  const canNotifications = can('admin:settings')
  const keys = canNotifications ? ['notifications', 'pin'] : ['pin']
  const { tab, setTab } = useUrlTab(canNotifications ? 'notifications' : 'pin', {
    keys,
    // Tab Profil Sekolah dihapus: identitas sekolah diedit di Desain Rapor,
    // satu-satunya jalur tulis ke kolom kop (school_settings).
    legacy: { profile: 'notifications' },
  })

  return (
    <ShellStagger>
      <ShellItem>
        <PageHeader
          title="Pengaturan"
          subtitle="Notifikasi WhatsApp otomatis, PIN kas, dan konfigurasi lainnya"
        />
      </ShellItem>
      <ShellItem>
        <Tabs
          activeKey={tab}
          onChange={setTab}
          items={[
            ...(canNotifications
              ? [{ key: 'notifications', label: 'Notifikasi', children: <NotificationsTab /> }]
              : []),
            { key: 'pin', label: 'PIN Kas', children: <KasPinTab /> },
          ]}
        />
      </ShellItem>
    </ShellStagger>
  )
}
