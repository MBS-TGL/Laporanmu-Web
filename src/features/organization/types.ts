export type PositionGroup = 'leadership' | 'academic' | 'administration' | 'support'

export const POSITION_GROUP_META: Record<PositionGroup, { label: string; order: number }> = {
  leadership: { label: 'Pimpinan', order: 1 },
  academic: { label: 'Akademik', order: 2 },
  administration: { label: 'Administrasi', order: 3 },
  support: { label: 'Pendukung', order: 4 },
}

export const POSITION_GROUP_ORDER: PositionGroup[] = [
  'leadership',
  'academic',
  'administration',
  'support',
]

/** Baris staff_positions (0093): master jabatan fungsional. */
export interface StaffPosition {
  id: string
  key: string
  label: string
  label_ar: string | null
  description: string | null
  group_key: PositionGroup
  sort_order: number
  is_signing: boolean
  deleted_at: string | null
  created_at?: string
}

export interface PositionFormValues {
  label: string
  label_ar?: string
  description?: string
  group_key: PositionGroup
  sort_order: number
  is_signing: boolean
}

/** Baris position_assignments (0093): penugasan per tahun ajaran. */
export interface PositionAssignment {
  id: string
  position_id: string
  employee_id: string
  academic_year_id: string
  entity_id: string | null
  started_at: string
  ended_at: string | null
  is_primary: boolean
  decree_no: string | null
  note: string | null
  /** URL publik spesimen TTD pemegang utama (migrasi 0169). */
  signature_url?: string | null
  deleted_at: string | null
  created_at?: string
  staff_positions?: { key: string; label: string; group_key: PositionGroup } | null
  employees?: { id: string; name: string; photo_url: string | null } | null
  academic_years?: { id: string; name: string } | null
}

export interface AssignmentFormValues {
  position_id: string
  employee_id: string
  academic_year_id: string
  /** Wajib: menentukan tahun ajaran arsip lewat trigger guard_year. */
  started_at: string
  ended_at?: string
  is_primary: boolean
  decree_no?: string
  note?: string
}

/** Pemetaan dokumen resmi ke jabatan penanda tangan milik satu lembaga. */
export interface DocumentSignerOverride {
  id: string
  document_key: string
  position_id: string
  entity_id: string | null
}

/** Hasil RPC resolve_signer: `found: false` berarti jabatan belum ditetapkan. */
export type Signer =
  | { found: false; reason: string }
  | {
      found: true
      employee_id: string
      name: string
      /** Nomor Bukti Mengajar/NBM guru penanda tangan; null bila belum diisi. */
      nbm: string | null
      title_id: string
      title_ar: string | null
      decree_no: string | null
      started_at: string | null
      academic_year_id: string
    }
