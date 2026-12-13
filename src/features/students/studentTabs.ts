// Peta tab halaman Santri: satu sumber untuk kunci, grup, dan judul.
// `studentTabs.test.ts` menjaga agar tidak ada tab yang hilang diam-diam.

export interface StudentTabMeta {
  title: string
  subtitle: (total?: number) => string
}

export interface StudentTabGroup {
  key: string
  label: string
  subs: string[]
}

export const STUDENT_TAB_ITEMS = [
  { key: 'active', label: 'Santri Aktif' },
  { key: 'achievement', label: 'Rekap Prestasi' },
  { key: 'scholarship', label: 'Beasiswa' },
  { key: 'archive', label: 'Arsip' },
  { key: 'alumni', label: 'Alumni' },
  { key: 'tracer', label: 'Tracer' },
  { key: 'guardian', label: 'Hub Wali' },
]

/**
 * Dua tingkat: data yang dibaca harian vs riwayat. Enam tab sejajar membuat
 * "Hub Wali" dan "Tracer" terasa sederajat dengan "Santri Aktif"
 * (docs/UI-PATTERN.md §1a). Key `?tab=` tetap key sub.
 */
export const STUDENT_GROUPS: StudentTabGroup[] = [
  { key: 'data', label: 'Data', subs: ['active', 'achievement', 'scholarship', 'guardian'] },
  { key: 'history', label: 'Riwayat', subs: ['archive', 'alumni', 'tracer'] },
]

/** Nilai `?tab=` lama dari bookmark lama. */
export const STUDENT_TAB_LEGACY: Record<string, string> = {
  aktif: 'active',
  arsip: 'archive',
  wali: 'guardian',
  prestasi: 'achievement',
}

export const STUDENT_TAB_META: Record<string, StudentTabMeta> = {
  active: {
    title: 'Santri',
    subtitle: (total) => `Kelola ${total ?? '…'} santri aktif`,
  },
  achievement: {
    title: 'Rekap Prestasi',
    subtitle: () => 'Lomba, beasiswa, dan penghargaan lintas santri',
  },
  scholarship: {
    title: 'Beasiswa',
    subtitle: () => 'Sumber, bentuk bantuan, dan masa berlaku beasiswa santri',
  },
  archive: {
    title: 'Arsip Santri',
    subtitle: () => 'Pulihkan santri yang sudah diarsipkan',
  },
  alumni: {
    title: 'Alumni',
    subtitle: () => 'Jejak santri lulus, riwayat poin, rapor, dan log',
  },
  tracer: {
    title: 'Tracer Alumni',
    subtitle: () => 'Kegiatan alumni setelah lulus: kuliah, kerja, atau wirausaha',
  },
  guardian: {
    title: 'Hub Wali',
    subtitle: () => 'Rekap ayah, ibu, dan wali per keluarga',
  },
}
