import type { HalaqahMember } from './types'

/**
 * Santri yang sudah mencapai Wafa Gharib, tetapi belum memegang peran
 * Munaqosyah di kelompok ini. Dipakai sebagai sinyal, bukan penetapan otomatis:
 * keputusan tetap di tangan musyrif lewat tombol Tambah.
 */
export function findWafaCandidates(members: HalaqahMember[]): HalaqahMember[] {
  return members.filter(
    (m) => m.students?.wafa_level === 'gharib' && (m.role ?? 'student') !== 'munaqosyah',
  )
}
