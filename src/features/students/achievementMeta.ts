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

export function achievementCategoryLabel(category: string): string {
  return ACHIEVEMENT_CATEGORY_META[category]?.label ?? category
}

export function achievementLevelLabel(level: string | null | undefined): string {
  if (!level) return ''
  return ACHIEVEMENT_LEVEL_LABEL[level] ?? level
}
