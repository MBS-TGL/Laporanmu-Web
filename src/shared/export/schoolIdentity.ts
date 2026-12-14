import { supabase } from '../../lib/supabase'

/** Identitas kop laporan: hanya data yang benar-benar diatur di `school_settings`. */
export interface SchoolIdentity {
  name: string
  address: string | null
  logoUrl: string | null
  town: string | null
  headmasterName: string | null
  headmasterTitle: string | null
}

interface SchoolIdentityRow {
  school_name?: string | null
  school_address?: string | null
  school_address_line1?: string | null
  school_address_line2?: string | null
  logo_url?: string | null
  school_town?: string | null
  headmaster_name_id?: string | null
  headmaster_title_id?: string | null
}

/**
 * Baca identitas sekolah untuk kop cetak/ekspor. Null bila profil sekolah belum
 * diatur atau query gagal, supaya dokumen tetap bisa dibuat tanpa kop karangan.
 */
export async function fetchSchoolIdentity(): Promise<SchoolIdentity | null> {
  const { data, error } = await supabase.rpc('current_school_settings').maybeSingle()
  if (error) return null

  const row = (data ?? {}) as SchoolIdentityRow
  const name = row.school_name?.trim()
  if (!name) return null

  const address =
    row.school_address?.trim() ||
    [row.school_address_line1?.trim(), row.school_address_line2?.trim()]
      .filter(Boolean)
      .join(', ') ||
    null

  return {
    name,
    address,
    logoUrl: row.logo_url?.trim() || null,
    town: row.school_town?.trim() || null,
    headmasterName: row.headmaster_name_id?.trim() || null,
    headmasterTitle: row.headmaster_title_id?.trim() || null,
  }
}
