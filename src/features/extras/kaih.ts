/**
 * 7 Kebiasaan Anak Indonesia Hebat (Kemendikdasmen):
 * bangun pagi, beribadah, berolahraga, makan sehat dan bergizi, gemar belajar,
 * bermasyarakat, tidur cepat.
 *
 * Sumber kebenaran label & urutan tetap tabel `mutabaah_habits`; konstanta di
 * sini hanya untuk fallback render saat master belum termuat, dan untuk skala
 * nilai yang dipakai form input.
 */

export interface KaihHabit {
  key: string
  label: string
  sort_order: number
  is_active: boolean
}

export const KAIH_HABITS: KaihHabit[] = [
  { key: 'bangun_pagi', label: 'Bangun Pagi', sort_order: 1, is_active: true },
  { key: 'beribadah', label: 'Beribadah', sort_order: 2, is_active: true },
  { key: 'berolahraga', label: 'Berolahraga', sort_order: 3, is_active: true },
  { key: 'makan_sehat', label: 'Makan Sehat dan Bergizi', sort_order: 4, is_active: true },
  { key: 'gemar_belajar', label: 'Gemar Belajar', sort_order: 5, is_active: true },
  { key: 'bermasyarakat', label: 'Bermasyarakat', sort_order: 6, is_active: true },
  { key: 'tidur_cepat', label: 'Tidur Cepat', sort_order: 7, is_active: true },
]

/** Skala nilai 0..3 per subkegiatan. */
export const KAIH_VALUE_LABEL = ['Tidak', 'Sebagian', 'Ya', 'Penuh'] as const
export const KAIH_MAX_VALUE = 3

/** Peta `item_id -> nilai 0..3`; nilai 0 tidak disimpan. */
export type KaihEntries = Record<string, number>

/**
 * Poin satu hari. Penuh (3) memberi poin penuh subkegiatan; Sebagian (1)
 * sepertiga. Sama dengan `sync_mutabaah_totals()` di DB, jadi angka di form
 * dan angka tersimpan selalu identik.
 */
export function kaihScore(
  entries: KaihEntries,
  items: Array<{ id: string; points: number }>,
): { total: number; filled: number } {
  const byId = new Map(items.map((i) => [i.id, Number(i.points) || 0]))
  let total = 0
  let filled = 0
  for (const [itemId, value] of Object.entries(entries)) {
    if (!Number.isFinite(value) || value <= 0) continue
    filled += 1
    total += ((byId.get(itemId) ?? 1) * value) / KAIH_MAX_VALUE
  }
  return { total: Math.round(total * 100) / 100, filled }
}

/** Hanya entri bernilai > 0 yang dikirim; nilai 0 dihapus dari map. */
export function cleanKaihEntries(entries: KaihEntries): KaihEntries {
  const out: KaihEntries = {}
  for (const [k, v] of Object.entries(entries)) {
    if (Number.isFinite(v) && v > 0) out[k] = v
  }
  return out
}

/**
 * Entri tersimpan yang layak dimuat ke form.
 *
 * Menyimpan lewat `upsert` mengganti seluruh `items`, jadi form WAJIB memuat
 * isian lama lebih dulu. Nilai nol/negatif dibuang, dan butir yang sudah tidak
 * ada di master ikut dibuang agar tidak menulis id hantu.
 */
export function carryStoredEntries(
  stored: Record<string, number> | null | undefined,
  items: Array<{ id: string }>,
): KaihEntries {
  const validIds = new Set(items.map((i) => i.id))
  const out: KaihEntries = {}
  for (const [id, value] of Object.entries(stored ?? {})) {
    const n = Number(value)
    if (validIds.has(id) && Number.isFinite(n) && n > 0) out[id] = n
  }
  return out
}

/** Kelompokkan subkegiatan per kebiasaan, urut kebiasaan lalu urutan butir. */
export function groupKaihItems<T extends { habit_key: string; sort_order: number }>(
  items: T[],
  habits: KaihHabit[] = KAIH_HABITS,
): Array<{ habit: KaihHabit; items: T[] }> {
  const activeHabits = [...habits].filter((h) => h.is_active).sort((a, b) => a.sort_order - b.sort_order)
  return activeHabits.map((habit) => ({
    habit,
    items: items
      .filter((i) => i.habit_key === habit.key)
      .sort((a, b) => a.sort_order - b.sort_order),
  }))
}
