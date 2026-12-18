import { lazy, memo, Suspense, useMemo, useState } from 'react'
import { LoadingBlock } from '../../shared/components/LoadingBlock'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { TabBar } from '../../shared/components/TabBar'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { DataTab as DataTabRaw } from './components/DataTab'
import { useEmployees } from './hooks'

// Data Pegawai (tab default) tetap statis; sisanya dimuat saat dibuka.
// memo menjaga panel keep-alive yang tersembunyi tidak render ulang.
const DataTab = memo(DataTabRaw)
const WorkloadTab = memo(
  lazy(() => import('./tabs/WorkloadTab').then((m) => ({ default: m.WorkloadTab }))),
)
const ArchivePage = memo(
  lazy(() => import('./ArchivePage').then((m) => ({ default: m.ArchivePage }))),
)
const HomeroomTab = memo(
  lazy(() => import('./tabs/HomeroomTab').then((m) => ({ default: m.HomeroomTab }))),
)
const LeavesTab = memo(
  lazy(() => import('./tabs/LeavesTab').then((m) => ({ default: m.LeavesTab }))),
)
const DocumentsTab = memo(
  lazy(() => import('./tabs/DocumentsTab').then((m) => ({ default: m.DocumentsTab }))),
)
const PayrollTab = memo(
  lazy(() => import('./tabs/PayrollTab').then((m) => ({ default: m.PayrollTab }))),
)

// ─── Shell: satu halaman Pegawai bertab (pola ?tab= — SKILLS.md §Skill 2) ───
const EMPLOYEE_TAB_ITEMS = [
  { key: 'data', label: 'Data Pegawai' },
  { key: 'homeroom', label: 'Wali Kelas' },
  { key: 'workload', label: 'Beban Mengajar' },
  { key: 'leaves', label: 'Cuti & Izin' },
  { key: 'documents', label: 'Dokumen & Kontrak' },
  { key: 'payroll', label: 'Penggajian' },
  { key: 'archive', label: 'Arsip' },
]

/**
 * Dua tingkat: pekerjaan aktif vs arsip. Arsip bukan pekerjaan harian, jadi
 * tidak sejajar dengan Data/Wali Kelas/Beban Mengajar
 * (docs/UI-PATTERN.md §1a). Key `?tab=` tetap key sub.
 */
const EMPLOYEE_GROUPS: { key: string; label: string; subs: string[] }[] = [
  {
    key: 'main',
    label: 'Data & Penugasan',
    subs: ['data', 'homeroom', 'workload', 'leaves', 'documents'],
  },
  { key: 'archived', label: 'Arsip', subs: ['archive'] },
  { key: 'salary', label: 'Penggajian', subs: ['payroll'] },
]

/** Judul & subtitle per tab — dirender shell di ATAS tab bar (pola AttendancePage). */
const EMPLOYEE_TAB_META: Record<string, { title: string; subtitle: (total?: number) => string }> = {
  data: {
    title: 'Pegawai',
    subtitle: (total) => `Kelola ${total ?? '…'} guru, musyrif, dan tenaga kependidikan`,
  },
  homeroom: {
    title: 'Wali Kelas',
    subtitle: () => 'Penetapan wali kelas per kelas',
  },
  workload: {
    title: 'Beban Mengajar',
    subtitle: () => 'Sebaran jam mengajar dan cakupan mapel',
  },
  leaves: {
    title: 'Cuti & Izin',
    subtitle: () => 'Pengajuan cuti, izin, sakit, dan dinas luar pegawai',
  },
  documents: {
    title: 'Dokumen & Kontrak',
    subtitle: () => 'SK, kontrak, sertifikat, dan tanggal kedaluwarsanya',
  },
  payroll: {
    title: 'Penggajian',
    subtitle: () => 'Komponen gaji pegawai per periode',
  },
  archive: {
    title: 'Arsip Pegawai',
    subtitle: () => 'Pulihkan pegawai yang sudah diarsipkan',
  },
}

/** Halaman Pegawai: data, wali kelas, beban mengajar, dan arsip dalam satu route (?tab=). */
export function EmployeesPage() {
  const { tab, setTab } = useUrlTab('data', {
    keys: EMPLOYEE_TAB_ITEMS.map((t) => t.key),
    legacy: { beban: 'workload', arsip: 'archive', wali: 'homeroom' },
  })
  // Cache dibagi dengan useEmployees di tab data — tanpa fetch ganda
  const employeesQuery = useEmployees({ page: 1, pageSize: 1000 })
  const meta = EMPLOYEE_TAB_META[tab] ?? EMPLOYEE_TAB_META.data
  // Host aksi di ujung kanan tab bar — diisi tiap tab via useTabActions (ActionsSlot)
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)

  const groups = useMemo(() => EMPLOYEE_GROUPS, [])
  const group = groups.find((item) => item.subs.includes(tab)) ?? groups[0]

  // Sub yang pernah dibuka tetap ter-mount agar query dan state lokal tidak
  // diulang saat berpindah tab (pola AdminPage).
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])

  const panelId = (key: string) => `employees-panel-${key}`

  const renderTab = (key: string) => {
    switch (key) {
      case 'workload':
        return <WorkloadTab active={tab === 'workload'} />
      case 'homeroom':
        return <HomeroomTab active={tab === 'homeroom'} />
      case 'leaves':
        return <LeavesTab />
      case 'documents':
        return <DocumentsTab />
      case 'payroll':
        return <PayrollTab />
      case 'archive':
        return <ArchivePage />
      default:
        return <DataTab active={tab === 'data'} onNavigateTab={setTab} />
    }
  }

  const mounted = group.subs.filter((key) => key === tab || visited.includes(key))
  const showPills = group.subs.length > 1

  return (
    <TabActionsContext.Provider value={actionsHost}>
      <ShellStagger>
        <ShellItem>
          <PageHeader
            title={meta.title}
            subtitle={meta.subtitle(employeesQuery.data?.total)}
            extra={<div ref={setActionsHost} style={{ display: 'flex', alignItems: 'center' }} />}
          />
        </ShellItem>
        <ShellItem>
          <TabBar
            variant="underline"
            idPrefix="employees"
            label="Bagian pegawai"
            items={groups.map((item) => ({
              key: item.key,
              label: item.label,
              panelId: panelId(item.subs[0]),
            }))}
            value={group.key}
            onChange={(groupKey) => {
              const target = groups.find((item) => item.key === groupKey)
              if (target) setTab(target.subs[0])
            }}
          />
          {showPills && (
            <TabBar
              variant="pill"
              idPrefix={`employees-${group.key}`}
              label={`Bagian ${group.label}`}
              items={group.subs.map((key) => ({
                key,
                label: EMPLOYEE_TAB_ITEMS.find((item) => item.key === key)?.label ?? key,
                panelId: panelId(key),
              }))}
              value={tab}
              onChange={setTab}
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
                  showPills ? `employees-${group.key}-tab-${key}` : `employees-tab-${group.key}`
                }
                hidden={!isActive}
                tabIndex={0}
              >
                <Suspense fallback={<LoadingBlock minHeight={260} />}>{renderTab(key)}</Suspense>
              </div>
            )
          })}
        </ShellItem>
      </ShellStagger>
    </TabActionsContext.Provider>
  )
}
