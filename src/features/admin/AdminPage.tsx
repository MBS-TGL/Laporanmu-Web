import { Suspense, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Empty } from 'antd'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { useFlag } from '../../shared/hooks/useFeatureFlags'
import { useTableStats } from './hooks'
import { TABLE_CONFIG } from './api'
import { TabBar } from '../../shared/components/TabBar'
import { AdminTokens } from './ui'
import {
  ADMIN_LEGACY,
  ADMIN_META,
  ADMIN_META_FALLBACK,
  ALL_TAB_KEYS,
  defaultSubOf,
  resolveView,
  visibleGroups,
} from './adminTabs'
import { useRbac } from '../../shared/rbac/useRbac'

/**
 * Halaman Admin & developer tools — satu route bertab (pola ?tab=, lihat
 * SKILLS.md §Skill 2). Lima tab utama, tiap grup berisi sub-tab pill yang tetap
 * memakai key `?tab=` lama (users, roles, database, …) agar bookmark dan
 * tautan ALIAS_REDIRECTS tetap jalan.
 *
 * Tab bar dirender sendiri (bukan AntD `Tabs`) karena `Tabs` menyembunyikan
 * tab yang meluber ke menu "..." — di sini bar boleh di-scroll horizontal.
 * Role guard developer/admin tetap di route (RoleRoute di router.tsx).
 */
export function AdminPage() {
  const { tab, setTab } = useUrlTab('overview', {
    keys: ALL_TAB_KEYS,
    legacy: ADMIN_LEGACY,
  })
  const { can } = useRbac()
  const apiFlag = useFlag('system.api')

  // Grup tanpa satu pun sub berhak/aktif disembunyikan dari tab bar.
  const groups = useMemo(() => visibleGroups(can, apiFlag), [can, apiFlag])
  const view = useMemo(() => resolveView(tab, groups), [tab, groups])

  // URL memakai key kanonik sub-tab: key grup (`users-access`), key legacy
  // (`pengguna`), atau key yang tak berhak ditulis ulang ke sub pertama grup,
  // sekali, dengan replace agar tidak menumpuk history. `/admin` tanpa param
  // tetap bersih (tidak dipaksa jadi `?tab=overview`).
  const [searchParams, setSearchParams] = useSearchParams()
  const rawParam = searchParams.get('tab')
  useEffect(() => {
    const canonical = view.subKey
    if (!canonical || rawParam === null || rawParam === canonical) return
    const next = new URLSearchParams(searchParams)
    next.set('tab', canonical)
    setSearchParams(next, { replace: true, preventScrollReset: true })
  }, [rawParam, view.subKey, searchParams, setSearchParams])

  // Sub yang pernah dibuka tetap ter-mount agar query dan state lokal (mis.
  // `?q=` di UsersTab) tidak diulang saat berpindah pill. Dicatat saat render,
  // bukan di effect, supaya tidak memicu render berantai.
  const [visited, setVisited] = useState<string[]>(() => [view.subKey])
  if (!visited.includes(view.subKey)) setVisited([...visited, view.subKey])

  const meta = ADMIN_META[view.subKey] ?? ADMIN_META_FALLBACK
  // Subtitle dinamis tab database — cache dibagi dengan useTableStats di tab
  // (tanpa fetch ganda).
  const statsQuery = useTableStats()
  const dbRows = (statsQuery.data ?? []).reduce((sum, t) => sum + t.total, 0)
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)

  const panelId = (groupKey: string, subKey: string) => `admin-${groupKey}-panel-${subKey}`

  return (
    <AdminTokens>
      <TabActionsContext.Provider value={actionsHost}>
        <ShellStagger>
          <ShellItem>
            <PageHeader
              title={meta.title}
              subtitle={
                view.subKey === 'database' && statsQuery.data
                  ? `${TABLE_CONFIG.length} tabel terpantau · ${dbRows.toLocaleString('id-ID')} total baris`
                  : meta.subtitle
              }
              extra={<div ref={setActionsHost} style={{ display: 'flex', alignItems: 'center', gap: 8 }} />}
            />
          </ShellItem>
          {groups.length === 0 ? (
            <ShellItem>
              <Empty description="Tidak ada tab yang dapat diakses" />
            </ShellItem>
          ) : (
            <ShellItem>
              <TabBar
                variant="underline"
                idPrefix="admin"
                label="Bagian Administrasi"
                items={groups.map((group) => ({
                  key: group.key,
                  label: group.label,
                  // Tab utama mengontrol panel sub pertamanya; panel sub lain
                  // dimiliki pill, jadi cukup satu target yang ditunjuk.
                  panelId: panelId(group.key, group.subs[0].key),
                }))}
                value={view.groupKey}
                onChange={(groupKey) => setTab(defaultSubOf(groupKey, groups))}
              />
              {groups.map((group) => {
                // Grup non-aktif tidak dirender (hemat query). Di dalam grup
                // aktif, sub yang pernah dibuka tetap ter-mount dengan
                // `hidden` agar state lokal & cache query tidak diulang.
                if (group.key !== view.groupKey) return null
                const showPills = group.subs.length > 1
                const mounted = group.subs.filter(
                  (sub) => sub.key === view.subKey || visited.includes(sub.key),
                )
                return (
                  <div key={group.key}>
                    {showPills && (
                      <TabBar
                        variant="pill"
                        idPrefix={`admin-${group.key}`}
                        label={`Bagian ${group.label}`}
                        items={group.subs.map((sub) => ({
                          key: sub.key,
                          label: sub.label,
                          panelId: panelId(group.key, sub.key),
                        }))}
                        value={view.subKey}
                        onChange={setTab}
                      />
                    )}
                    {mounted.map((sub) => {
                      const isSubActive = sub.key === view.subKey
                      return (
                        <div
                          key={sub.key}
                          role="tabpanel"
                          id={panelId(group.key, sub.key)}
                          aria-labelledby={
                            showPills ? `admin-${group.key}-tab-${sub.key}` : `admin-tab-${group.key}`
                          }
                          hidden={!isSubActive}
                          tabIndex={0}
                        >
                          <Suspense
                            fallback={
                              <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
                                <span className="route-spinner" />
                              </div>
                            }
                          >
                            {sub.render({ active: isSubActive, onNavigateTab: setTab })}
                          </Suspense>
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </ShellItem>
          )}
        </ShellStagger>
      </TabActionsContext.Provider>
    </AdminTokens>
  )
}
