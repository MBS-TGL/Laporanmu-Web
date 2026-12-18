/**
 * Peta tab Halaqah. Dipisah dari page supaya penjaga kontrak (key grup tidak
 * boleh bertabrakan dengan key sub) bisa mengimpornya tanpa memuat query
 * Supabase milik tab.
 */
export type HalaqahTabKey =
  | 'attendance'
  | 'setoran'
  | 'kelompok'
  | 'penilaian'
  | 'prestasi'
  | 'targets'
  | 'analytics'

export const HALAQAH_TAB_META: Record<HalaqahTabKey, { label: string; subtitle: string }> = {
  attendance: { label: 'Absensi', subtitle: 'Kehadiran santri per kelompok' },
  setoran: { label: 'Setoran', subtitle: 'Setoran hafalan ziyadah dan murojaah' },
  penilaian: { label: 'Sumatif', subtitle: 'Penilaian sumatif per surat dan kelengkapan rapor' },
  prestasi: { label: 'Prestasi', subtitle: 'Buku prestasi harian per santri' },
  kelompok: { label: 'Kelompok', subtitle: 'Kelompok, musyrif, dan anggota' },
  targets: { label: 'Capaian Juz', subtitle: 'Target dan capaian hafalan per juz' },
  analytics: { label: 'Analitik', subtitle: 'Kualitas setoran, capaian target, dan santri terajin' },
}

/**
 * Tujuh tab dipisah dua tingkat: kegiatan harian vs penilaian hafalan — pola
 * `AdminPage` (docs/UI-PATTERN.md §1a). Key `?tab=` tetap key sub agar tautan
 * lama (`/halaqah?tab=setoran`) tidak berubah.
 *
 * Setoran bersyarat (flag + izin); grupnya disembunyikan bila tidak berhak,
 * bukan hanya sub-nya, supaya tidak ada grup berisi satu tab.
 */
export const HALAQAH_GROUPS: { key: string; label: string; subs: HalaqahTabKey[] }[] = [
  { key: 'activity', label: 'Kegiatan', subs: ['attendance', 'setoran', 'kelompok'] },
  { key: 'assessment', label: 'Penilaian', subs: ['penilaian', 'prestasi', 'targets', 'analytics'] },
]

export const HALAQAH_TAB_KEYS: readonly HalaqahTabKey[] = HALAQAH_GROUPS.flatMap(
  (group) => group.subs,
)

export function isHalaqahTabKey(key: string): key is HalaqahTabKey {
  return (HALAQAH_TAB_KEYS as readonly string[]).includes(key)
}
