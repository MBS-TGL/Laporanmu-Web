import type { HalaqahMemberRole } from './types'

/** Baris embed `halaqah_members` (tanpa agregasi server). */
export interface MemberRow {
  role: HalaqahMemberRole | null
  deleted_at: string | null
}

export interface MemberSummary {
  /** Anggota aktif (baris yang tidak terhapus). */
  total: number
  byRole: Record<HalaqahMemberRole, number>
}

const ZERO_ROLES: Record<HalaqahMemberRole, number> = {
  student: 0,
  mudabbir: 0,
  munaqosyah: 0,
}

/**
 * Hitung anggota dari baris embed, bukan dari `count` server.
 * Selain bebas agregasi SQL, `deleted_at` kini ikut dihitung: `count` embed
 * tidak memfilternya sehingga angka lama bisa melebihi anggota nyata.
 */
export function summarizeMembers(members: MemberRow[] | undefined): MemberSummary {
  const byRole: Record<HalaqahMemberRole, number> = { ...ZERO_ROLES }
  let total = 0
  for (const member of members ?? []) {
    if (member.deleted_at) continue
    total += 1
    byRole[member.role ?? 'student'] += 1
  }
  return { total, byRole }
}

/** Baris pengurus, mis. "2 Mudabbir · 1 Munaqosyah"; kosong tanpa pengurus. */
export function formatRoleCounts(summary: MemberSummary): string {
  const parts: string[] = []
  if (summary.byRole.mudabbir > 0) parts.push(`${summary.byRole.mudabbir} Mudabbir`)
  if (summary.byRole.munaqosyah > 0) parts.push(`${summary.byRole.munaqosyah} Munaqosyah`)
  return parts.join(' · ')
}
