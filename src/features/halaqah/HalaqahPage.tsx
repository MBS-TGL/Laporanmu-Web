import { memo, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { useFlag } from '../../shared/hooks/useFeatureFlags'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { useProfile } from '../../shared/hooks/useProfile'
import { useRbac } from '../../shared/rbac/useRbac'
import { KelompokTab as KelompokTabRaw } from './tabs/KelompokTab'
import { PrestasiTab as PrestasiTabRaw } from './tabs/PrestasiTab'
import { PresensiTab as PresensiTabRaw } from './tabs/PresensiTab'
import { SetoranTab as SetoranTabRaw } from './tabs/SetoranTab'
import { AssessmentTab as AssessmentTabRaw } from './tabs/AssessmentTab'
import { TahfidzTargetsTab as TahfidzTargetsTabRaw } from '../extras/TahfidzTargetsTab'

// Keep-alive tab: memo mencegah panel tersembunyi render ulang.
const KelompokTab = memo(KelompokTabRaw)
const PrestasiTab = memo(PrestasiTabRaw)
const PresensiTab = memo(PresensiTabRaw)
const SetoranTab = memo(SetoranTabRaw)
const AssessmentTab = memo(AssessmentTabRaw)
const TahfidzTargetsTab = memo(TahfidzTargetsTabRaw)
import {
  HALAQAH_GROUPS,
  HALAQAH_TAB_KEYS,
  HALAQAH_TAB_META,
  isHalaqahTabKey,
  type HalaqahTabKey,
} from './halaqahTabs'

/** Halaman Halaqah: absensi, setoran, penilaian, dan capaian dalam satu route (?tab=). */
export function HalaqahPage() {
  const { tab, setTab } = useUrlTab('attendance', {
    keys: HALAQAH_TAB_KEYS,
    legacy: { presensi: 'attendance' },
  })
  const { profile } = useProfile()
  const { can } = useRbac()
  // Tab Setoran menggantikan halaman Tahfidz lama — gate flag modul + perm baca
  const setoranEnabled = useFlag('module.tahfidz', true) && can('tahfidz:read')
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)

  const groups = useMemo(
    () =>
      HALAQAH_GROUPS.map((group) => ({
        ...group,
        subs: group.subs.filter((key) => key !== 'setoran' || (profile && setoranEnabled)),
      })).filter((group) => group.subs.length > 0),
    [profile, setoranEnabled],
  )

  // Deep link ke tab yang tidak tersedia → kembali ke tab default (pola tab
  // machines di AttendancePage).
  useEffect(() => {
    const allowed = groups.some((group) => (group.subs as readonly string[]).includes(tab))
    if (!allowed) setTab('attendance')
  }, [tab, groups, setTab])

  const group = groups.find((item) => item.subs.includes(tab as HalaqahTabKey)) ?? groups[0]
  const meta = HALAQAH_TAB_META[tab as HalaqahTabKey] ?? HALAQAH_TAB_META.attendance

  // Nama grup di URL (mis. ?tab=assessment) ditulis ulang ke sub pertamanya.
  const [searchParams, setSearchParams] = useSearchParams()
  const rawParam = searchParams.get('tab')
  useEffect(() => {
    const owner = groups.find((item) => item.key === rawParam)
    if (!owner) return
    const next = new URLSearchParams(searchParams)
    next.set('tab', owner.subs[0])
    setSearchParams(next, { replace: true, preventScrollReset: true })
  }, [rawParam, groups, searchParams, setSearchParams])

  // Sub yang pernah dibuka tetap ter-mount agar query dan state lokal tidak
  // diulang saat berpindah pill.
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])

  const panelId = (key: string) => `halaqah-panel-${key}`

  const renderTab = (key: HalaqahTabKey) => {
    switch (key) {
      case 'attendance':
        return <PresensiTab active={tab === 'attendance'} />
      case 'setoran':
        return <SetoranTab active={tab === 'setoran'} />
      case 'penilaian':
        return <AssessmentTab active={tab === 'penilaian'} />
      case 'prestasi':
        return <PrestasiTab active={tab === 'prestasi'} />
      case 'targets':
        return <TahfidzTargetsTab />
      default:
        return <KelompokTab active={tab === 'kelompok'} />
    }
  }

  const mounted = group.subs.filter((key) => key === tab || visited.includes(key))
  const showPills = group.subs.length > 1

  return (
    <TabActionsContext.Provider value={actionsHost}>
      <PageHeader
        title="Halaqah"
        subtitle={meta.subtitle}
        extra={<div ref={setActionsHost} style={{ display: 'flex', alignItems: 'center' }} />}
      />
      <TabBar
        variant="underline"
        idPrefix="halaqah"
        label="Bagian halaqah"
        items={groups.map((item) => ({
          key: item.key,
          label: item.label,
          panelId: panelId(item.subs[0]),
        }))}
        value={group.key}
        onChange={(groupKey) => {
          const target = groups.find((item) => item.key === groupKey)
          if (target && isHalaqahTabKey(target.subs[0])) setTab(target.subs[0])
        }}
      />
      {showPills && (
        <TabBar
          variant="pill"
          idPrefix={`halaqah-${group.key}`}
          label={`Bagian ${group.label}`}
          items={group.subs.map((key) => ({
            key,
            label: HALAQAH_TAB_META[key].label,
            panelId: panelId(key),
          }))}
          value={tab}
          onChange={(key) => {
            if (isHalaqahTabKey(key)) setTab(key)
          }}
        />
      )}
      {mounted.map((key) => {
        const isActive = key === tab
        return (
          <div
            key={key}
            role="tabpanel"
            id={panelId(key)}
            aria-labelledby={
              showPills ? `halaqah-${group.key}-tab-${key}` : `halaqah-tab-${group.key}`
            }
            hidden={!isActive}
            tabIndex={0}
          >
            {renderTab(key)}
          </div>
        )
      })}
    </TabActionsContext.Provider>
  )
}
