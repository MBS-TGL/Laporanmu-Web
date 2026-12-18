/**
 * Peta tab Dokumen Akademik. Dipisah dari page supaya penjaga kontrak
 * (key grup tidak boleh bertabrakan dengan key sub) bisa mengimpornya tanpa
 * ikut memuat query Supabase milik tab.
 */
export type DocTabKey =
  | 'report-card'
  | 'khs'
  | 'transcript'
  | 'register'
  | 'clearance'

/**
 * Tujuh tab terlalu rata untuk dipindai sekali lihat, dan AntD `Tabs`
 * menyembunyikan sisanya ke menu "..." di ponsel. Karena itu dipisah dua
 * tingkat: grup domain (underline) + sub jenis dokumen (pill), pola
 * `AdminPage` (docs/UI-PATTERN.md §1a).
 *
 * Key `?tab=` tetap key sub (report-card, khs, …) supaya bookmark dan alias
 * lama tidak berubah.
 */
export const DOC_GROUPS: { key: string; label: string; subs: DocTabKey[] }[] = [
  { key: 'grades', label: 'Nilai', subs: ['report-card', 'khs', 'transcript'] },
  { key: 'records', label: 'Buku & Yudisium', subs: ['register', 'clearance'] },
]

export const DOC_TAB_KEYS: readonly DocTabKey[] = DOC_GROUPS.flatMap((group) => group.subs)

export const DOC_TAB_META: Record<DocTabKey, { title: string; subtitle: string }> = {
  'report-card': {
    title: 'Cetak Rapor',
    subtitle: 'Rapor satu santri per semester: nilai, predikat, dan cetak berkop',
  },
  khs: {
    title: 'KHS',
    subtitle: 'Rekap nilai satu santri per semester',
  },
  transcript: {
    title: 'Transkrip',
    subtitle: 'Nilai lintas tahun ajaran',
  },
  register: {
    title: 'Buku Induk',
    subtitle: 'Biodata santri per kelas',
  },
  clearance: {
    title: 'Yudisium',
    subtitle: 'Pemeriksaan syarat kelulusan',
  },
}

export function isDocTabKey(key: string): key is DocTabKey {
  return (DOC_TAB_KEYS as readonly string[]).includes(key)
}
