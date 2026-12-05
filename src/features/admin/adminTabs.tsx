import type { ReactNode } from 'react'
import { OverviewTab } from './tabs/OverviewTab'
import { InsightsTab } from './tabs/InsightsTab'
import { UsersTab } from './tabs/UsersTab'
import { RolesTab } from './tabs/RolesTab'
import { FlagsTab } from './tabs/FlagsTab'
import { AutomationTab } from './tabs/AutomationTab'
import { DatabaseTab } from './tabs/DatabaseTab'
import { TrashTab } from './tabs/TrashTab'
import { StorageTab } from './tabs/StorageTab'
import { MediaTab } from './tabs/MediaTab'
import { AuditTab } from './tabs/AuditTab'
import { IntegrationsTab } from './tabs/IntegrationsTab'
import { PortalAccessTab } from './tabs/PortalAccessTab'

/** Konteks yang dibutuhkan isi sub-tab saat dirender. */
export interface AdminRenderCtx {
  /** true hanya bila grup DAN sub-tab ini sedang aktif (gerbang useTabActions). */
  active: boolean
  /** Pindah ke sub-tab lain lewat key `?tab=` (dipakai ringkasan). */
  onNavigateTab: (tab: string) => void
}

export interface AdminSub {
  key: string
  label: string
  perm: string
  /** Opsional: gerbang feature flag, mis. `system.api` untuk Integrasi. */
  flag?: string
  render: (ctx: AdminRenderCtx) => ReactNode
}

export interface AdminGroup {
  key: string
  label: string
  subs: AdminSub[]
}

export interface AdminView {
  groupKey: string
  subKey: string
}

/**
 * Lima tab utama. Sub-tab di dalamnya tetap memakai key `?tab=` yang lama,
 * jadi bookmark `/admin?tab=roles` tidak berubah. Urutan grup = urutan tab bar.
 */
export const ADMIN_GROUPS: AdminGroup[] = [
  {
    key: 'overview',
    label: 'Ringkasan',
    subs: [
      {
        key: 'overview',
        label: 'Ringkasan',
        perm: 'admin:access',
        render: ({ active, onNavigateTab }) => (
          <OverviewTab active={active} onNavigateTab={onNavigateTab} />
        ),
      },
    ],
  },
  {
    key: 'users-access',
    label: 'Pengguna & Akses',
    subs: [
      {
        key: 'users',
        label: 'Pengguna',
        perm: 'admin:users',
        render: ({ active }) => <UsersTab active={active} />,
      },
      {
        key: 'roles',
        label: 'Peran & Hak Akses',
        perm: 'admin:roles',
        render: ({ active }) => <RolesTab active={active} />,
      },
      {
        key: 'portal',
        label: 'Akses Portal',
        perm: 'admin:access',
        render: ({ active }) => <PortalAccessTab active={active} />,
      },
    ],
  },
  {
    key: 'system-automation',
    label: 'Sistem & Otomasi',
    subs: [
      {
        key: 'settings',
        label: 'Pengaturan Sistem',
        perm: 'admin:settings',
        render: ({ active }) => <FlagsTab active={active} />,
      },
      {
        key: 'automation',
        label: 'Otomasi',
        perm: 'admin:automation',
        render: ({ active }) => <AutomationTab active={active} />,
      },
      {
        key: 'integrations',
        label: 'Integrasi',
        perm: 'admin:integrations',
        flag: 'system.api',
        render: ({ active }) => <IntegrationsTab active={active} />,
      },
    ],
  },
  {
    key: 'data-storage',
    label: 'Data & Penyimpanan',
    subs: [
      {
        key: 'database',
        label: 'Basis Data',
        perm: 'admin:database',
        render: ({ active }) => <DatabaseTab active={active} />,
      },
      {
        key: 'trash',
        label: 'Sampah',
        perm: 'trash:read',
        render: ({ active }) => <TrashTab active={active} />,
      },
      {
        key: 'storage',
        label: 'Penyimpanan',
        perm: 'admin:storage',
        render: ({ active }) => <StorageTab active={active} />,
      },
      {
        key: 'media',
        label: 'Media',
        perm: 'media:read',
        render: ({ active }) => <MediaTab active={active} />,
      },
    ],
  },
  {
    key: 'audit-ai',
    label: 'Audit & AI',
    subs: [
      {
        key: 'insights',
        label: 'Analisis AI',
        perm: 'admin:access',
        render: ({ active }) => <InsightsTab active={active} />,
      },
      {
        key: 'audit',
        label: 'Jejak Audit',
        perm: 'admin:audit',
        render: ({ active }) => <AuditTab active={active} />,
      },
    ],
  },
]

/** Judul & subtitle per sub-tab — satu sumber untuk PageHeader shell. */
export const ADMIN_META: Record<string, { title: string; subtitle: string }> = {
  overview: {
    title: 'Administrasi',
    subtitle: 'Pantauan data, aktivitas sistem, dan akses cepat',
  },
  insights: {
    title: 'Analisis AI',
    subtitle: 'Ringkasan, temuan, dan saran dari data sekolah',
  },
  users: {
    title: 'Pengguna',
    subtitle: 'Kelola akun staf, peran, dan pemulihan akses',
  },
  roles: {
    title: 'Peran & Hak Akses',
    subtitle: 'Atur peran dan hak akses per modul',
  },
  settings: {
    title: 'Pengaturan Sistem',
    subtitle: 'Saklar fitur, mode perawatan, dan diagnosis aplikasi',
  },
  automation: {
    title: 'Otomasi',
    subtitle: 'Jalankan tugas pemeliharaan secara manual',
  },
  integrations: {
    title: 'Integrasi',
    subtitle: 'Kunci API dan penerimaan pendaftar otomatis',
  },
  portal: {
    title: 'Akses Portal',
    subtitle: 'Sesi portal, percobaan login, dan langganan notifikasi',
  },
  database: {
    title: 'Basis Data',
    subtitle: 'Volume tabel, integritas, dan pemeliharaan data',
  },
  storage: {
    title: 'Penyimpanan',
    subtitle: 'Berkas terbesar dan pembersihan berkas yatim',
  },
  media: {
    title: 'Media',
    subtitle: 'Unggah dan kelola berkas dengan cek referensi',
  },
  trash: {
    title: 'Sampah',
    subtitle: 'Data terhapus: pulihkan atau hapus permanen',
  },
  audit: {
    title: 'Jejak Audit',
    subtitle: 'Jejak perubahan data oleh pengguna',
  },
}

export const ADMIN_META_FALLBACK = ADMIN_META.overview

export const GROUP_KEYS: string[] = ADMIN_GROUPS.map((g) => g.key)
export const SUB_KEYS: string[] = ADMIN_GROUPS.flatMap((g) => g.subs.map((s) => s.key))
/** Key `?tab=` yang sah: grup (ditulis ulang ke sub pertama) maupun sub. */
export const ALL_TAB_KEYS: string[] = Array.from(new Set([...GROUP_KEYS, ...SUB_KEYS]))

/** Nilai `?tab=` warisan yang masih dibaca dari bookmark lama. */
export const ADMIN_LEGACY: Record<string, string> = {
  ringkasan: 'overview',
  pengguna: 'users',
  pengaturan: 'settings',
  otomatisasi: 'automation',
  sampah: 'trash',
  penyimpanan: 'storage',
}

/**
 * Grup yang boleh dilihat role ini: sub tanpa izin dibuang, grup tanpa sub
 * tersisa ikut hilang agar tab bar tidak pernah menampilkan tab kosong.
 */
export function visibleGroups(can: (perm: string) => boolean, apiFlag: boolean): AdminGroup[] {
  return ADMIN_GROUPS.map((group) => ({
    ...group,
    subs: group.subs.filter((sub) => can(sub.perm) && (!sub.flag || apiFlag)),
  })).filter((group) => group.subs.length > 0)
}

function viewOfGroup(group: AdminGroup): AdminView {
  return { groupKey: group.key, subKey: group.subs[0]?.key ?? group.key }
}

/**
 * Petakan nilai `?tab=` ke pasangan grup+sub. Sub langsung menang atas grup,
 * grup jatuh ke sub pertamanya, dan nilai tak dikenal/tak berhak jatuh ke
 * grup pertama yang terlihat.
 */
export function resolveView(view: string, groups: AdminGroup[]): AdminView {
  const asGroup = groups.find((g) => g.key === view)
  if (asGroup) return viewOfGroup(asGroup)
  const owner = groups.find((g) => g.subs.some((s) => s.key === view))
  if (owner) return { groupKey: owner.key, subKey: view }
  const first = groups[0]
  return first ? viewOfGroup(first) : { groupKey: '', subKey: '' }
}

/** Sub pertama sebuah grup — dipakai saat user mengklik tab utama. */
export function defaultSubOf(groupKey: string, groups: AdminGroup[]): string {
  const group = groups.find((g) => g.key === groupKey)
  return group?.subs[0]?.key ?? 'overview'
}
