import { supabase } from '../../lib/supabase'
import { fetchWaSettingsStatus, sendWaBroadcast } from '../students/api'
import { waPhoneDigits } from '../students/wa'
import { resolveGuardianPhone } from '../../shared/utils/guardianPhone'
import { specFor } from './letters'
import type { OfficialLetter } from './types'

/**
 * Pesan WA saat surat resmi BK diterbitkan. Hanya untuk surat yang terikat
 * santri; surat tugas/undangan tidak punya wali untuk dihubungi.
 * Memuat tautan verifikasi QR yang sama dengan yang tercetak.
 */
const TEMPLATE =
  "Assalamu'alaikum Bpk/Ibu {wali},\n\n" +
  'Kami informasikan bahwa {nama} (kelas {kelas}) telah menerbitkan:\n' +
  '{jenis_surat} No. {nomor}\n' +
  'Perihal: {perihal}\n\n' +
  'Keaslian surat dapat diperiksa melalui tautan berikut:\n' +
  '{verifikasi}\n\n' +
  'Terima kasih perhatian dan kerja samanya.'

function renderTemplate(body: string, fields: Record<string, string>): string {
  return body.replace(/\{(\w+)\}/g, (_, tag: string) => fields[tag] ?? `{${tag}}`)
}

interface LetterStudent {
  name: string
  classes: { name: string } | null
}

/** Fire-and-forget: kegagalan WA tidak boleh menggagalkan penerbitan surat. */
export async function maybeSendLetterWa(letter: OfficialLetter): Promise<void> {
  try {
    if (letter.group_key !== 'bk' || !letter.student_id) return

    const status = await fetchWaSettingsStatus()
    if (!status.configured || !status.auto_bk_wa) return

    const { data, error } = await supabase
      .from('students')
      .select('name, classes!students_class_id_fkey(name)')
      .eq('id', letter.student_id)
      .maybeSingle()
    if (error) throw error
    const student = data as unknown as LetterStudent | null

    const contact = await resolveGuardianPhone(letter.student_id)
    if (!contact.phone) return

    const message = renderTemplate(TEMPLATE, {
      wali: contact.name ?? 'Bpk/Ibu',
      nama: student?.name ?? 'Santri',
      kelas: student?.classes?.name ?? '-',
      jenis_surat: specFor(letter.type).label,
      nomor: letter.letter_no,
      perihal: letter.subject,
      verifikasi: `${window.location.origin}/verify?token=${letter.verify_token}`,
    })

    const result = await sendWaBroadcast([{ target: waPhoneDigits(contact.phone), message }])
    if (!result.ok) console.warn('[wa-auto] kirim WA surat gagal:', result.reason, result.detail)
  } catch (err) {
    console.warn('[wa-auto] gagal mengirim WA surat:', err)
  }
}
