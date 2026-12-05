export type LetterType =
  | 'panggilan'
  | 'peringatan'
  | 'pujian'
  | 'tugas'
  | 'undangan'
  | 'keterangan'
  | 'sertifikat'
  | 'rekomendasi'
  | 'umum'

export type LetterGroup = 'bk' | 'general' | 'kedinasan' | 'akademik'

export type LetterDirection = 'outgoing' | 'incoming'

export interface LetterStudent {
  id: string
  name: string
  registration_code: string
  class_id: string | null
  classes?: { name: string } | null
  guardian_name: string | null
  guardian_relation: string | null
  phone: string | null
}

/** Baris `official_letters` (0031 + perluasan 0094). */
export interface OfficialLetter {
  id: string
  student_id: string | null
  type: LetterType
  group_key: LetterGroup
  direction: LetterDirection
  letter_no: string
  subject: string
  body_text: string
  verify_token: string
  issued_date: string
  recipient: string | null
  sender: string | null
  file_url: string | null
  numbering_rule_id: string | null
  academic_year_id: string | null
  related_report_id: string | null
  created_by: string | null
  created_at: string
  students?: LetterStudent | null
}

export interface LetterPayload {
  direction: LetterDirection
  type: LetterType
  /** Diabaikan server (diambil dari tipe), disertakan demi keterbacaan pemanggil. */
  group_key?: LetterGroup
  student_id?: string | null
  /** Opsional: server menghasilkan nomor bila tidak diisi. */
  letter_no?: string
  subject: string
  body_text: string
  issued_date?: string
  recipient?: string | null
  sender?: string | null
  numbering_rule_id?: string | null
  related_report_id?: string | null
}

/**
 * Aturan penomoran surat (numbering_rules). Satu aturan per jenis surat per
 * entity; `is_default` hanya penanda seed dan tidak diedit dari UI.
 */
export interface NumberingRule {
  id: string
  name: string
  unit_code: string
  group_key: LetterGroup
  letter_type: LetterType
  code: string
  format: string
  reset_period: 'year' | 'month' | 'never'
  is_default: boolean
  entity_id: string | null
  deleted_at: string | null
  created_at?: string
}

export interface NumberingRuleFormValues {
  name: string
  unit_code: string
  group_key: LetterGroup
  letter_type: LetterType
  code: string
  format: string
  reset_period: 'year' | 'month' | 'never'
}

/** Hasil RPC next_letter_number. */
export interface NextNumber {
  number: string
  seq: number
  period_key: string
  rule_id: string
}
