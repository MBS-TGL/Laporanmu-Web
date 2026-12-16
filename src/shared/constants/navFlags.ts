/**
 * Helper peta feature flag tanpa dependensi ikon.
 *
 * `navItems.tsx` mengimpor 45 ikon @ant-design/icons untuk data menu. Modul
 * yang hanya butuh `buildFlagMap` (mis. useFeatureFlags yang dipanggil
 * PublicGate di halaman publik) TIDAK boleh mengimpor navItems, kalau tidak
 * seluruh chunk ikon ikut masuk jalur awal.
 */

/** Peta key flag → enabled. Bila undefined/belum termuat, item ber-flag tetap tampil (fail-open). */
export function buildFlagMap(
  flags?: { key: string; enabled: boolean }[] | null,
): Record<string, boolean> | undefined {
  if (!flags) return undefined
  const map: Record<string, boolean> = {}
  for (const f of flags) map[f.key] = f.enabled
  return map
}
