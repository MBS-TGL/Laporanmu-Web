/** Label & warna kategori prestasi, satu sumber untuk tabel, form, dan ekspor. */
export const ACHIEVEMENT_CATEGORY_META: Record<string, { label: string; color: string }> = {
  lomba: { label: 'Lomba', color: 'blue' },
  beasiswa: { label: 'Beasiswa', color: 'green' },
  organik: { label: 'Organisasi', color: 'purple' },
  lainnya: { label: 'Lainnya', color: 'default' },
}

export const ACHIEVEMENT_LEVEL_LABEL: Record<string, string> = {
  sekolah: 'Sekolah',
  kabupaten: 'Kabupaten/Kota',
  provinsi: 'Provinsi',
  nasional: 'Nasional',
  internasional: 'Internasional',
}

export const ACHIEVEMENT_TYPE_OPTIONS = [
  { value: 'akademik', label: 'Akademik' },
  { value: 'non_akademik', label: 'Non-Akademik' },
]

/** Saran peringkat untuk AutoComplete di form prestasi. */
export const ACHIEVEMENT_RANK_OPTIONS = [
  'Juara 1',
  'Juara 2',
  'Juara 3',
  'Juara Harapan 1',
  'Juara Harapan 2',
  'Juara Harapan 3',
  'Finalis',
].map((value) => ({ value }))

export function achievementCategoryLabel(category: string): string {
  return ACHIEVEMENT_CATEGORY_META[category]?.label ?? category
}

export function achievementLevelLabel(level: string | null | undefined): string {
  if (!level) return ''
  return ACHIEVEMENT_LEVEL_LABEL[level] ?? level
}

/** Urutan tingkat dari rendah ke tinggi; dipakai sorter tabel. */
export function achievementLevelRank(level: string | null): number {
  if (!level) return 0
  const order = Object.keys(ACHIEVEMENT_LEVEL_LABEL)
  const index = order.indexOf(level)
  return index < 0 ? order.length + 1 : index + 1
}
