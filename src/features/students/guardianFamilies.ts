import type { GuardianFamilyRow } from './api'
import type { GuardianRelation } from './types'

export interface FamilyGroup {
  key: string
  name: string
  relations: GuardianRelation[]
  phone: string | null
  occupation: string | null
  address: string | null
  issues: string[]
  students: { id: string; name: string; registration_code: string | null; class_name: string | null }[]
}

/**
 * Bagian data wali yang menghalangi tindak lanjut. Nama satu kata bukan cacat:
 * banyak wali memakai nama tunggal. Yang membuat keluarga tidak bisa dihubungi
 * hanya nomor HP kosong.
 */
export function guardianIssues(phone: string | null): string[] {
  return phone ? [] : ['Nomor HP belum diisi']
}

/** Gabungkan baris guardian per keluarga: grup by no. HP (digit), fallback nama. */
export function groupGuardianFamilies(rows: GuardianFamilyRow[]): FamilyGroup[] {
  const groups = new Map<string, FamilyGroup>()
  for (const row of rows) {
    const name = row.name?.trim()
    if (!name) continue
    const phoneDigits = row.phone?.replace(/\D/g, '') ?? ''
    const key = phoneDigits.length >= 8 ? `hp:${phoneDigits}` : `nama:${name.toLowerCase()}`
    const existing = groups.get(key)
    if (existing) {
      if (!existing.relations.includes(row.relation)) existing.relations.push(row.relation)
      if (!existing.phone && row.phone) existing.phone = row.phone
      if (!existing.occupation && row.occupation) existing.occupation = row.occupation
      if (!existing.address && row.address) existing.address = row.address
      if (row.student && !existing.students.some((s) => s.id === row.student!.id)) {
        existing.students.push(row.student)
      }
    } else {
      groups.set(key, {
        key,
        name,
        relations: [row.relation],
        phone: row.phone,
        occupation: row.occupation,
        address: row.address,
        issues: [],
        students: row.student ? [row.student] : [],
      })
    }
  }
  return Array.from(groups.values())
    .map((group) => ({ ...group, issues: guardianIssues(group.phone) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
}
