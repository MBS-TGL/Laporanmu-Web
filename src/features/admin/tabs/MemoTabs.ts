import { lazy, memo } from 'react'

// Sub-tab admin dimuat saat pertama dibuka DAN di-memo agar panel yang sudah
// ter-mount (hidden) tidak ikut render ulang saat berpindah pill. Sebelumnya
// ke-12 tab ikut chunk /admin (±64 KB gz) dan semuanya static.

export const UsersTab = memo(
  lazy(() => import('./UsersTab').then((m) => ({ default: m.UsersTab }))),
)
export const RolesTab = memo(
  lazy(() => import('./RolesTab').then((m) => ({ default: m.RolesTab }))),
)
export const PortalAccessTab = memo(
  lazy(() => import('./PortalAccessTab').then((m) => ({ default: m.PortalAccessTab }))),
)
export const FlagsTab = memo(
  lazy(() => import('./FlagsTab').then((m) => ({ default: m.FlagsTab }))),
)
export const AutomationTab = memo(
  lazy(() => import('./AutomationTab').then((m) => ({ default: m.AutomationTab }))),
)
export const IntegrationsTab = memo(
  lazy(() => import('./IntegrationsTab').then((m) => ({ default: m.IntegrationsTab }))),
)
export const DatabaseTab = memo(
  lazy(() => import('./DatabaseTab').then((m) => ({ default: m.DatabaseTab }))),
)
export const TrashTab = memo(
  lazy(() => import('./TrashTab').then((m) => ({ default: m.TrashTab }))),
)
export const StorageTab = memo(
  lazy(() => import('./StorageTab').then((m) => ({ default: m.StorageTab }))),
)
export const MediaTab = memo(lazy(() => import('./MediaTab').then((m) => ({ default: m.MediaTab }))))
export const InsightsTab = memo(
  lazy(() => import('./InsightsTab').then((m) => ({ default: m.InsightsTab }))),
)
export const AuditTab = memo(lazy(() => import('./AuditTab').then((m) => ({ default: m.AuditTab }))))
