import type { SuspensionStatus } from './types'

/**
 * Label dan warna status skorsing.
 *
 * Sebelumnya salinan identik ini ada di `SuspensionPage` dan `DetailDrawer`.
 * Dua salinan berarti satu perubahan label bisa menyimpang di salah satunya;
 * kartu ponsel akan jadi salinan ketiga kalau tidak disatukan.
 */
export const STATUS_META: Record<SuspensionStatus, { label: string; color: string }> = {
  active: { label: 'Aktif', color: 'orange' },
  completed: { label: 'Selesai', color: 'green' },
  cancelled: { label: 'Dibatalkan', color: 'default' },
}
