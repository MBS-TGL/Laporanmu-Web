import { supabase } from '../../lib/supabase'
import { softDelete } from '../../shared/api/crud'
import { logAudit } from '../../shared/utils/auditLogger'
import { localDateOnly } from '../../shared/utils/dateOnly'
import type { TahfidzInsightRow } from './tahfidzInsights'
import type {
  HalaqahAssessment,
  HalaqahAssessmentDraft,
  HalaqahAssessmentFilters,
  HalaqahAttendanceRow,
  HalaqahAttendanceUpsert,
  HalaqahFormValues,
  HalaqahGroup,
  HalaqahMember,
  HalaqahMemberRole,
  HalaqahSession,
  TahfidzFilters,
  TahfidzFormValues,
  TahfidzRecord,
  TahfidzStats,
} from './types'

export async function fetchHalaqah(): Promise<HalaqahGroup[]> {
  const { data, error } = await supabase
    .from('halaqah_groups')
    .select('*, employees(id, name), members:halaqah_members(role, deleted_at)')
    .is('deleted_at', null)
    .order('name')
  if (error) throw error
  return (data ?? []) as unknown as HalaqahGroup[]
}

export async function createHalaqah(values: HalaqahFormValues): Promise<HalaqahGroup> {
  const { data, error } = await supabase
    .from('halaqah_groups')
    .insert({
      name: values.name.trim(),
      musyrif_id: values.musyrif_id || null,
      gender: values.gender || null,
      place: values.place?.trim() || null,
      schedule: values.schedule?.trim() || null,
      capacity: values.capacity ?? 0,
      notes: values.notes?.trim() || null,
    })
    .select('*')
    .single()
  if (error) throw error
  return data as HalaqahGroup
}

export async function updateHalaqah(id: string, values: HalaqahFormValues): Promise<HalaqahGroup> {
  const { data, error } = await supabase
    .from('halaqah_groups')
    .update({
      name: values.name.trim(),
      musyrif_id: values.musyrif_id || null,
      gender: values.gender || null,
      place: values.place?.trim() || null,
      schedule: values.schedule?.trim() || null,
      capacity: values.capacity ?? 0,
      notes: values.notes?.trim() || null,
    })
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data as HalaqahGroup
}

export async function softDeleteHalaqah(id: string): Promise<void> {
  const { error } = await supabase
    .from('halaqah_groups')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

export async function fetchHalaqahMembers(groupId: string): Promise<HalaqahMember[]> {
  const { data, error } = await supabase
    .from('halaqah_members')
    .select(
      '*, students(id, name, registration_code, wafa_level, classes!students_class_id_fkey(name))',
    )
    .eq('group_id', groupId)
    .is('deleted_at', null)
    .order('joined_at')
  if (error) throw error
  return (data ?? []) as unknown as HalaqahMember[]
}

/** Tambah anggota — yang sudah tergabung dilewati (aman dari unique aktif). */
export async function addHalaqahMembers(
  groupId: string,
  studentIds: string[],
  role: HalaqahMemberRole = 'student',
): Promise<number> {
  const existing = await fetchHalaqahMembers(groupId)
  const existingSet = new Set(existing.map((m) => m.student_id))
  const fresh = studentIds.filter((id) => !existingSet.has(id))
  if (fresh.length === 0) return 0

  const { error } = await supabase
    .from('halaqah_members')
    .insert(fresh.map((student_id) => ({ group_id: groupId, student_id, role })))
  if (error) throw error
  return fresh.length
}

/** Ubah peran anggota (anggota ⇄ mudabbir ⇄ munaqosyah) tanpa keluar kelompok. */
export async function updateHalaqahMemberRole(
  memberId: string,
  role: HalaqahMemberRole,
): Promise<void> {
  const { error } = await supabase.from('halaqah_members').update({ role }).eq('id', memberId)
  if (error) throw error
  void logAudit({
    action: 'UPDATE',
    source: 'OPERATIONAL',
    tableName: 'halaqah_members',
    recordId: memberId,
    newData: { role },
  })
}

export async function removeHalaqahMember(memberId: string): Promise<void> {
  const { error } = await supabase
    .from('halaqah_members')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', memberId)
  if (error) throw error
}

// ─── Presensi halaqah ────────────────────────────────────────────────────────

export async function fetchHalaqahAttendance(
  groupId: string,
  session: HalaqahSession,
  year: number,
  month: number,
): Promise<HalaqahAttendanceRow[]> {
  const { data, error } = await supabase
    .from('halaqah_attendance')
    .select('id, group_id, student_id, session, year, month, days, notes')
    .eq('group_id', groupId)
    .eq('session', session)
    .eq('year', year)
    .eq('month', month)
  if (error) throw error
  return (data ?? []) as HalaqahAttendanceRow[]
}

/** Upsert presensi — konflik pada unique (group, santri, sesi, tahun, bulan). */
export async function saveHalaqahAttendance(payload: HalaqahAttendanceUpsert[]): Promise<void> {
  if (payload.length === 0) return
  const { error } = await supabase
    .from('halaqah_attendance')
    .upsert(payload, { onConflict: 'group_id,student_id,session,year,month' })
  if (error) throw error
}

// ─── Setoran hafalan (tahfidz) ───────────────────────────────────────────────

// students!inner agar filter embed (students.name) bisa dipakai
const RECORD_SELECT =
  '*, student:students!inner(id, name, registration_code), teacher:employees!tahfidz_records_employee_id_fkey(id, name)'

const BOOK_SELECT =
  `${RECORD_SELECT}, verifier:employees!tahfidz_records_verified_by_employee_fkey(id, name)`

export async function fetchTahfidz(
  filters: TahfidzFilters,
): Promise<{ data: TahfidzRecord[]; total: number }> {
  const { search, kind, quality, academicYearId, from, to, studentIds, page, pageSize } = filters
  const fromIdx = (page - 1) * pageSize

  let query = supabase.from('tahfidz_records').select(RECORD_SELECT, { count: 'exact' })

  if (search) query = query.ilike('students.name', `%${search}%`)
  if (kind) query = query.eq('kind', kind)
  if (quality) query = query.eq('quality', quality)
  if (academicYearId) query = query.eq('academic_year_id', academicYearId)
  if (from) query = query.gte('recorded_at', from)
  if (to) query = query.lte('recorded_at', to)
  // Scope musyrif: setoran santri anggota kelompok guru tsb
  if (studentIds?.length) query = query.in('student_id', studentIds)

  const { data, count, error } = await query
    .order('recorded_at', { ascending: false })
    .range(fromIdx, fromIdx + pageSize - 1)

  if (error) throw error
  return { data: (data ?? []) as unknown as TahfidzRecord[], total: count ?? 0 }
}

// Statistik murah: 4 query head-count (tanpa payload baris)
export async function fetchTahfidzStats(studentIds?: string[]): Promise<TahfidzStats> {
  const base = () => {
    let q = supabase.from('tahfidz_records').select('id', { count: 'exact', head: true })
    // Scope musyrif — tanpa scope, angka sekolah
    if (studentIds?.length) q = q.in('student_id', studentIds)
    return q
  }

  const weekAgo = new Date()
  weekAgo.setDate(weekAgo.getDate() - 6)
  const weekAgoStr = localDateOnly(weekAgo)

  const [total, ziyadah, murojaah, week] = await Promise.all([
    base(),
    base().eq('kind', 'ziyadah'),
    base().eq('kind', 'murojaah'),
    base().gte('recorded_at', weekAgoStr),
  ])

  return {
    total: total.count ?? 0,
    ziyadah: ziyadah.count ?? 0,
    murojaah: murojaah.count ?? 0,
    week: week.count ?? 0,
  }
}

export async function fetchTahfidzInsights(
  academicYearId: string,
  studentIds?: string[],
): Promise<TahfidzInsightRow[]> {
  const { data, error } = await supabase.rpc('tahfidz_insights', {
    p_academic_year_id: academicYearId,
    p_student_ids: studentIds ?? null,
  })
  if (error) throw error
  return ((data ?? []) as TahfidzInsightRow[]).map((row) => ({
    ...row,
    ziyadah: Number(row.ziyadah),
    murojaah: Number(row.murojaah),
    excellent: Number(row.excellent),
    good: Number(row.good),
    needs_work: Number(row.needs_work),
    unrated: Number(row.unrated),
    verified: Number(row.verified),
    total: Number(row.total),
    target_juz: Number(row.target_juz),
    completed_juz: Number(row.completed_juz),
  }))
}

export async function createTahfidz(values: TahfidzFormValues): Promise<TahfidzRecord> {
  const { data, error } = await supabase
    .from('tahfidz_records')
    .insert({
      student_id: values.student_id,
      employee_id: values.employee_id || null,
      kind: values.kind,
      surah: values.surah.trim(),
      from_ayat: values.from_ayat ?? null,
      to_ayat: values.to_ayat ?? null,
      quality: values.quality || null,
      note: values.note?.trim() || null,
      recorded_at: values.recorded_at,
    })
    .select(RECORD_SELECT)
    .single()
  if (error) throw error
  return data as unknown as TahfidzRecord
}

export async function updateTahfidz(id: string, values: TahfidzFormValues): Promise<TahfidzRecord> {
  const { data, error } = await supabase
    .from('tahfidz_records')
    .update({
      student_id: values.student_id,
      employee_id: values.employee_id || null,
      kind: values.kind,
      surah: values.surah.trim(),
      from_ayat: values.from_ayat ?? null,
      to_ayat: values.to_ayat ?? null,
      quality: values.quality || null,
      note: values.note?.trim() || null,
      recorded_at: values.recorded_at,
    })
    .eq('id', id)
    .select(RECORD_SELECT)
    .single()
  if (error) throw error
  return data as unknown as TahfidzRecord
}

export async function deleteTahfidz(id: string): Promise<void> {
  // `tahfidz_records` punya `deleted_at`, dan SELURUH pembacaan halaqah
  // memfilter `.is('deleted_at', null)`. Hard delete di sini tidak konsisten:
  // catatan setoran adalah riwayat capaian santri, jadi menghapusnya permanen
  // menghilangkan jejak yang justru dipakai saat rapor dicetak ulang.
  // Tidak ada unique constraint pada tabel ini, sehingga soft delete tidak
  // menghalangi penginputan ulang setoran yang sama.
  await softDelete('tahfidz_records', id)
}

// Riwayat hafalan satu santri (dipakai di form: setoran terakhir santri)
export async function fetchTahfidzByStudent(studentId: string, limit = 5): Promise<TahfidzRecord[]> {
  const { data, error } = await supabase
    .from('tahfidz_records')
    .select(RECORD_SELECT)
    .eq('student_id', studentId)
    .order('recorded_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []) as unknown as TahfidzRecord[]
}

// ─── Buku Prestasi: paraf pada setoran ───────────────────────────────────────

/**
 * Setoran satu kelompok pada rentang tanggal — bahan Buku Prestasi.
 * groupId opsional: bila null, ambil semua (dipakai saat scope admin).
 */
export async function fetchTahfidzForBook(
  studentIds: string[],
  from: string,
  to: string,
): Promise<TahfidzRecord[]> {
  if (studentIds.length === 0) return []
  const { data, error } = await supabase
    .from('tahfidz_records')
    .select(BOOK_SELECT)
    .in('student_id', studentIds)
    .is('deleted_at', null)
    .gte('recorded_at', from)
    .lte('recorded_at', to)
    .order('recorded_at')

  if (error) throw error
  return (data ?? []) as unknown as TahfidzRecord[]
}

/** Tandai paraf (atau lepas paraf bila verifiedBy null) pada beberapa setoran. */
export async function saveTahfidzVerification(
  ids: string[],
  verifiedBy: string | null,
): Promise<void> {
  if (ids.length === 0) return
  const { error } = await supabase
    .from('tahfidz_records')
    .update({
      verified_by_employee: verifiedBy,
      verified_at: verifiedBy ? new Date().toISOString() : null,
    })
    .in('id', ids)
  if (error) throw error
  void logAudit({
    action: 'UPDATE',
    source: 'OPERATIONAL',
    tableName: 'tahfidz_records',
    newData: { verified: ids.length, verified_by_employee: verifiedBy },
  })
}

// ─── Penilaian sumatif halaqah per surat ─────────────────────────────────────

const ASSESSMENT_SELECT =
  '*, items:halaqah_assessment_items(*), group:halaqah_groups(id, name), teacher:employees(id, name)'

/** Baris roster: santri aktif + kelompok + kelas, sebelum digabung penilaian. */
export interface AssessmentRosterRow {
  id: string
  name: string
  registration_code: string
  nisn: string | null
  class_name: string | null
  group_id: string | null
  group_name: string | null
}

/**
 * Santri yang bisa dinilai. Sumbernya keanggotaan halaqah (bukan seluruh
 * santri), karena penilaian ini milik kelompok. Alumni dan santri nonaktif
 * disaring di sini, bukan di layar.
 */
export async function fetchAssessmentRoster(
  groupIds?: string[],
): Promise<AssessmentRosterRow[]> {
  // Array kosong berarti "tidak ada kelompok dalam scope", bukan "semua kelompok".
  // Tanpa penjagaan ini, musyrif yang belum memegang kelompok melihat seluruh santri.
  if (groupIds && groupIds.length === 0) return []

  let query = supabase
    .from('halaqah_members')
    .select(
      // `students` punya TIGA relasi ke `classes` (class_id, last_class_id,
      // previous_class_id), jadi embed `classes(...)` polos ditolak PostgREST
      // dengan PGRST201 dan seluruh roster gagal dimuat. Selalu sebut FK-nya.
      'student_id, group_id, group:halaqah_groups(id, name), students!inner(id, name, registration_code, nisn, status, deleted_at, classes!students_class_id_fkey(name))',
    )
    .is('deleted_at', null)

  if (groupIds?.length) query = query.in('group_id', groupIds)

  const { data, error } = await query
  if (error) throw error

  const rows: AssessmentRosterRow[] = []
  const seen = new Set<string>()
  for (const raw of (data ?? []) as unknown as {
    student_id: string
    group_id: string
    group: { id: string; name: string } | null
    students: {
      id: string
      name: string
      registration_code: string
      nisn: string | null
      status: string
      deleted_at: string | null
      classes: { name: string } | null
    } | null
  }[]) {
    const s = raw.students
    if (!s || s.deleted_at || s.status !== 'active') continue
    if (seen.has(s.id)) continue
    seen.add(s.id)
    rows.push({
      id: s.id,
      name: s.name,
      registration_code: s.registration_code,
      nisn: s.nisn ?? null,
      class_name: s.classes?.name ?? null,
      group_id: raw.group_id ?? null,
      group_name: raw.group?.name ?? null,
    })
  }

  return rows.sort((a, b) => a.name.localeCompare(b.name))
}

/** Penilaian periode terpilih, termasuk seluruh item surat. */
export async function fetchAssessments(
  filters: HalaqahAssessmentFilters,
): Promise<HalaqahAssessment[]> {
  const { academicYearId, semester, groupId, studentIds } = filters
  // Tahun ajaran WAJIB. Penilaian bersifat per semester PER TAHUN, jadi tanpa
  // filter tahun query akan mencampur penilaian tahun lain dan rapor bisa
  // mencetak nilai yang salah. `undefined` diperlakukan sama seperti kosong.
  if (!academicYearId) return []
  let query = supabase
    .from('halaqah_assessments')
    .select(ASSESSMENT_SELECT)
    .eq('academic_year_id', academicYearId)
    .eq('semester', semester)
    .is('deleted_at', null)

  if (groupId) query = query.eq('group_id', groupId)
  // Scope musyrif / satu layar: array kosong berarti tidak ada yang perlu diambil.
  if (studentIds) {
    if (studentIds.length === 0) return []
    query = query.in('student_id', studentIds)
  }

  const { data, error } = await query
  if (error) throw error

  return (data ?? []) as unknown as HalaqahAssessment[]
}

/**
 * Simpan satu penilaian: kepala dulu, lalu item ditulis sebagai satu set.
 * Item yang suratnya tidak ada lagi di draft dihapus, sisanya di-upsert
 * melalui unique index (assessment_id, surah_number).
 */
export async function saveAssessment(
  draft: HalaqahAssessmentDraft,
): Promise<HalaqahAssessment> {
  const header = {
    academic_year_id: draft.academic_year_id,
    semester: draft.semester,
    group_id: draft.group_id,
    class_id: draft.class_id,
    student_id: draft.student_id,
    employee_id: draft.employee_id,
    tajwid_total: draft.tajwid_total,
    tajwid_correct: draft.tajwid_correct,
    tajwid_material: draft.tajwid_material,
    adab_comment: draft.adab_comment,
    tafhizh_comment: draft.tafhizh_comment,
    tajwid_comment: draft.tajwid_comment,
    tasmi_note: draft.tasmi_note,
    narrator_name: draft.narrator_name,
  }

  // Final berarti terkunci: jangan menimpa kepala yang sudah difinalkan.
  if (draft.id) {
    const { data: existing, error: readError } = await supabase
      .from('halaqah_assessments')
      .select('id, finalized_at')
      .eq('id', draft.id)
      .single()
    if (readError) throw readError
    if (existing?.finalized_at) {
      throw new Error('Penilaian sudah difinalkan. Buka kunci dulu untuk mengubah.')
    }
  }

  // Cari baris yang sudah ada untuk periode ini (unique index bersifat parsial,
  // jadi tidak bisa dipakai sebagai onConflict pada upsert).
  let assessmentId = draft.id ?? null
  if (!assessmentId) {
    const { data: found, error: findError } = await supabase
      .from('halaqah_assessments')
      .select('id')
      .eq('student_id', draft.student_id)
      .eq('semester', draft.semester)
      .eq('academic_year_id', draft.academic_year_id)
      .is('deleted_at', null)
      .maybeSingle()
    if (findError) throw findError
    assessmentId = found?.id ?? null
  }

  if (assessmentId) {
    const { error } = await supabase
      .from('halaqah_assessments')
      .update(header)
      .eq('id', assessmentId)
    if (error) throw error
  } else {
    const { data, error } = await supabase
      .from('halaqah_assessments')
      .insert(header)
      .select('id')
      .single()
    if (error) throw error
    assessmentId = data.id as string
  }

  // Item ditulis sebagai satu set: hapus semua lalu isi ulang. Lebih sederhana
  // dan tidak bisa menyisakan surat yang sudah dihapus guru.
  const { error: deleteError } = await supabase
    .from('halaqah_assessment_items')
    .delete()
    .eq('assessment_id', assessmentId)
  if (deleteError) throw deleteError

  if (draft.items.length > 0) {
    const { error: itemError } = await supabase.from('halaqah_assessment_items').insert(
      draft.items.map((item, index) => ({
        assessment_id: assessmentId,
        surah_number: item.surah_number,
        ayat_from: item.ayat_from,
        ayat_to: item.ayat_to,
        ayat_total: item.ayat_total,
        ayat_wrong: item.ayat_wrong,
        makharijul: item.makharijul,
        tajwid_grade: item.tajwid_grade,
        is_repeated: item.is_repeated,
        note: item.note,
        sort_order: item.sort_order ?? index,
      })),
    )
    if (itemError) throw itemError
  }

  const { data: saved, error: savedError } = await supabase
    .from('halaqah_assessments')
    .select(ASSESSMENT_SELECT)
    .eq('id', assessmentId)
    .single()
  if (savedError) throw savedError
  return saved as unknown as HalaqahAssessment
}

/** Finalkan satu penilaian (mengunci edit dari sisi aplikasi). */
export async function finalizeAssessment(id: string): Promise<void> {
  const { data: userData } = await supabase.auth.getUser()
  const { error } = await supabase
    .from('halaqah_assessments')
    .update({ finalized_at: new Date().toISOString(), finalized_by: userData.user?.id ?? null })
    .eq('id', id)
  if (error) throw error
  void logAudit({
    action: 'UPDATE',
    source: 'OPERATIONAL',
    tableName: 'halaqah_assessments',
    recordId: id,
    newData: { finalized: true },
  })
}

/** Buka kunci penilaian untuk koreksi. */
export async function unfinalizeAssessment(id: string): Promise<void> {
  const { error } = await supabase
    .from('halaqah_assessments')
    .update({ finalized_at: null, finalized_by: null })
    .eq('id', id)
  if (error) throw error
  void logAudit({
    action: 'UPDATE',
    source: 'OPERATIONAL',
    tableName: 'halaqah_assessments',
    recordId: id,
    newData: { finalized: false },
  })
}

/**
 * Kunci/buka penilaian sekelas sekaligus, dipanggil saat rapor periode itu
 * difinalkan atau dibuka.
 *
 * Alasannya kontrak arsip: tabel halaqah ikut tercetak di rapor. Kalau
 * penilaian masih bisa diedit setelah rapor difinalkan, cetak ulang arsip akan
 * menampilkan angka yang berbeda dari yang difinalkan (ARCHIVE.md prinsip 5-6).
 * Penilaian yang belum ada tidak dibuat di sini.
 */
export async function setAssessmentFinalization(args: {
  studentIds: string[]
  semester: 1 | 2
  academicYearId: string
  finalize: boolean
}): Promise<number> {
  const { studentIds, semester, academicYearId, finalize } = args
  if (studentIds.length === 0 || !academicYearId) return 0

  const { data: userData } = await supabase.auth.getUser()
  const { data, error } = await supabase
    .from('halaqah_assessments')
    .update({
      finalized_at: finalize ? new Date().toISOString() : null,
      finalized_by: finalize ? (userData.user?.id ?? null) : null,
    })
    .in('student_id', studentIds)
    .eq('semester', semester)
    .eq('academic_year_id', academicYearId)
    .is('deleted_at', null)
    .select('id')

  if (error) throw error
  const count = data?.length ?? 0
  if (count > 0) {
    void logAudit({
      action: 'UPDATE',
      source: 'OPERATIONAL',
      tableName: 'halaqah_assessments',
      newData: { finalized: finalize, count, semester, academicYearId },
    })
  }
  return count
}
