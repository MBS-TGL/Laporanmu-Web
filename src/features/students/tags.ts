export type TagMode = 'add' | 'remove'

/**
 * Terapkan daftar label ke satu santri. Tidak memutasi `current`.
 * `add` membuang duplikat dan spasi kosong; `remove` mengabaikan label yang
 * tidak dimiliki santri itu.
 */
export function applyTagChange(current: string[], tags: string[], mode: TagMode): string[] {
  if (mode === 'remove') {
    const drop = new Set(tags.map((t) => t.trim()).filter(Boolean))
    return current.filter((t) => !drop.has(t))
  }
  const seen = new Set(current)
  const next = [...current]
  for (const raw of tags) {
    const tag = raw.trim()
    if (!tag || seen.has(tag)) continue
    seen.add(tag)
    next.push(tag)
  }
  return next
}
