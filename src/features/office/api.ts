import { supabase } from '../../lib/supabase'
import { softDelete } from '../../shared/api/crud'
import { specFor } from './letters'
import type {
  LetterPayload,
  NextNumber,
  NumberingRule,
  NumberingRuleFormValues,
  OfficialLetter,
} from './types'

const LETTER_SELECT = `
  *,
  students!official_letters_student_id_fkey(
    id, name, registration_code, class_id,
    classes!students_class_id_fkey(name),
    guardian_name, guardian_relation, phone
  )
`

export async function fetchLetters(): Promise<OfficialLetter[]> {
  const { data, error } = await supabase
    .from('official_letters')
    .select(LETTER_SELECT)
    .is('deleted_at', null)
    .order('issued_date', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as OfficialLetter[]
}

/**
 * Terbitkan surat. Nomor diambil dan baris di-insert dalam satu transaksi
 * di DB (`issue_official_letter`), jadi nomor tidak pernah hangus saat
 * pengguna membatalkan form, dan dua penerbitan paralel tidak bertabrakan.
 */
export async function issueLetter(payload: LetterPayload): Promise<OfficialLetter> {
  const { data, error } = await supabase.rpc('issue_official_letter', {
    p_payload: {
      direction: payload.direction,
      type: payload.type,
      group_key: specFor(payload.type).group,
      student_id: payload.student_id ?? null,
      subject: payload.subject,
      body_text: payload.body_text,
      issued_date: payload.issued_date,
      recipient: payload.recipient ?? null,
      sender: payload.sender ?? null,
      numbering_rule_id: payload.numbering_rule_id ?? null,
      related_report_id: payload.related_report_id ?? null,
    },
  })
  if (error) throw error
  return data as OfficialLetter
}

export async function deleteLetter(id: string): Promise<void> {
  return softDelete('official_letters', id)
}

/** Pratinjau nomor berikutnya tanpa menaikkan urutan. */
export async function peekLetterNumber(ruleId: string, date: string): Promise<NextNumber> {
  const { data, error } = await supabase.rpc('peek_letter_number', {
    p_rule_id: ruleId,
    p_date: date,
  })
  if (error) throw error
  return data as NextNumber
}

export async function fetchNumberingRules(): Promise<NumberingRule[]> {
  const { data, error } = await supabase
    .from('numbering_rules')
    .select('*')
    .is('deleted_at', null)
    .order('group_key')
    .order('letter_type')
  if (error) throw error
  return (data ?? []) as NumberingRule[]
}

export async function createNumberingRule(
  values: NumberingRuleFormValues,
): Promise<NumberingRule> {
  const { data, error } = await supabase
    .from('numbering_rules')
    .insert({
      name: values.name.trim(),
      unit_code: values.unit_code.trim().toUpperCase(),
      group_key: values.group_key,
      letter_type: values.letter_type,
      code: values.code.trim().toUpperCase(),
      format: values.format.trim(),
      reset_period: values.reset_period,
      is_default: true,
    })
    .select('*')
    .single()
  if (error) throw error
  return data as NumberingRule
}

export async function updateNumberingRule(
  id: string,
  values: NumberingRuleFormValues,
): Promise<NumberingRule> {
  const { data, error } = await supabase
    .from('numbering_rules')
    .update({
      name: values.name.trim(),
      unit_code: values.unit_code.trim().toUpperCase(),
      group_key: values.group_key,
      letter_type: values.letter_type,
      code: values.code.trim().toUpperCase(),
      format: values.format.trim(),
      reset_period: values.reset_period,
    })
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data as NumberingRule
}

export async function deleteNumberingRule(id: string): Promise<void> {
  return softDelete('numbering_rules', id)
}

/**
 * Pesan ramah untuk kegagalan penomoran dan penerbitan surat.
 * Kode PostgreSQL diterjemahkan ke bahasa kerja, bukan dibiarkan mentah.
 */
export function letterErrorMessage(err: unknown): string {
  const error = err as { code?: string; message?: string } | null
  const message = error?.message ?? ''

  if (error?.code === '23505' && message.includes('numbering_rules_type_unique')) {
    return 'Jenis surat ini sudah punya aturan penomoran. Ubah aturan yang ada, bukan menambah baris baru.'
  }
  if (error?.code === '23505' && message.includes('letter_no')) {
    return 'Nomor surat ini sudah dipakai. Ambil nomor baru dari aturan penomoran.'
  }
  if (error?.code === '23514' && message.includes('official_letters_bk_student_check')) {
    return 'Surat bimbingan konseling wajib terikat ke satu santri.'
  }
  if (error?.code === 'P0001') {
    if (message.includes('terkunci')) {
      return 'Tahun ajaran surat ini terkunci. Buka kunci tahun di halaman Tahun Akademik.'
    }
    return message || 'Surat tidak dapat disimpan'
  }
  return message || 'Gagal menyimpan surat'
}
