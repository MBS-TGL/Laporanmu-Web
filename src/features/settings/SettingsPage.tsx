import { useState } from 'react'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { useRbac } from '../../shared/rbac/useRbac'
import { NotificationsTab } from './tabs/NotificationsTab'
import { KasPinTab } from './tabs/KasPinTab'

const TAB_ITEMS = [
  { key: 'notifications', label: 'Notifikasi' },
  { key: 'pin', label: 'PIN Kas' },
]

export function SettingsPage() {
  const { can } = useRbac()
  const canNotifications = can('admin:settings')
  const keys = canNotifications ? ['notifications', 'pin'] : ['pin']
  const items = TAB_ITEMS.filter((item) => keys.includes(item.key))
  const { tab, setTab } = useUrlTab(canNotifications ? 'notifications' : 'pin', {
    keys,
    // Tab Profil Sekolah dihapus: identitas sekolah diedit di Desain Rapor,
    // satu-satunya jalur tulis ke kolom kop (school_settings).
    legacy: { profile: 'notifications' },
  })
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])

  return (
    <ShellStagger>
      <ShellItem>
        <PageHeader
          title="Pengaturan"
          subtitle="Notifikasi WhatsApp otomatis, PIN kas, dan konfigurasi lainnya"
        />
      </ShellItem>
      <ShellItem>
        {items.length > 1 && (
          <TabBar
            variant="underline"
            idPrefix="settings"
            label="Bagian pengaturan"
            items={items.map((item) => ({
              key: item.key,
              label: item.label,
              panelId: `settings-panel-${item.key}`,
            }))}
            value={tab}
            onChange={setTab}
          />
        )}
        {items
          .filter((item) => item.key === tab || visited.includes(item.key))
          .map((item) => (
            <div
              key={item.key}
              role="tabpanel"
              id={`settings-panel-${item.key}`}
              aria-labelledby={items.length > 1 ? `settings-tab-${item.key}` : undefined}
              hidden={item.key !== tab}
              tabIndex={0}
            >
              {item.key === 'notifications' ? <NotificationsTab /> : <KasPinTab />}
            </div>
          ))}
      </ShellItem>
    </ShellStagger>
  )
}
