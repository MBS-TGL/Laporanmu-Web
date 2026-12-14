import { supabase } from '../../lib/supabase'
import { softDelete, softDeleteMany, hardDeleteMany } from '../../shared/api/crud'

/**
 * Data layer lima fitur tab (migrasi 0103). Satu file agar pola query/mutasi
 * konsisten dan mudah diaudit; hook react-query ada di `hooks.ts`.
 *
 * Catatan: `entity_id` diisi otomatis oleh trigger `set_entity_default`
 * (0092), jadi tidak pernah dikirim dari klien.
 */

// ─── 1. Mutabaah yaumiyah (tab Ibadah) ─────────────────────────────────────

export interface MutabaahLog {
  id: string
  student_id: string
  log_date: string
  /** 7 KAIH (0108): peta item_id -> nilai 0..3. Baris warisan 0103 berisi key lama. */
  items: Record<string, number>
  score: number | null
  note: string | null
  total_points: number
  filled_count: number
  academic_year_id: string | null
  students?: { id: string; name: string; registration_code: string; classes?: { name: string } | null } | null
}

export interface MutabaahUpsert {
  student_id: string
  log_date: string
  items: Record<string, number>
  score: number | null
  note: string | null
  total_points?: number
  filled_count?: number
}

export async function fetchMutabaah(params: {
  from: string
  to: string
  studentId?: string
}): Promise<MutabaahLog[]> {
  let q = supabase
    .from('mutabaah_logs')
    .select(
      'id, student_id, log_date, items, score, note, total_points, filled_count, academic_year_id, students (id, name, registration_code, classes!students_class_id_fkey (name))',
    )
    .gte('log_date', params.from)
    .lte('log_date', params.to)
    .is('deleted_at', null)
    .order('log_date', { ascending: false })
  if (params.studentId) q = q.eq('student_id', params.studentId)
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as unknown as MutabaahLog[]
}

export async function upsertMutabaah(value: MutabaahUpsert): Promise<void> {
  const { error } = await supabase
    .from('mutabaah_logs')
    .upsert(value, { onConflict: 'student_id,log_date' })
  if (error) throw error
}

/**
 * Satu baris KAIH untuk santri + tanggal tertentu.
 * Wajib dibaca sebelum menyimpan: upsert menimpa seluruh `items`, jadi tanpa
 * memuat baris yang ada lebih dulu, isian sebelumnya hilang diam-diam.
 */
export async function fetchMutabaahDay(
  studentId: string,
  logDate: string,
): Promise<{ items: Record<string, number>; note: string | null } | null> {
  const { data, error } = await supabase
    .from('mutabaah_logs')
    .select('items, note')
    .eq('student_id', studentId)
    .eq('log_date', logDate)
    .is('deleted_at', null)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const row = data as { items: Record<string, number> | null; note: string | null }
  return { items: row.items ?? {}, note: row.note }
}

// ─── 1b. 7 KAIH (0108) ─────────────────────────────────────────────────────

export interface KaihHabitRow {
  key: string
  label: string
  sort_order: number
  is_active: boolean
}

export interface KaihItem {
  id: string
  habit_key: string
  label: string
  points: number
  sort_order: number
  is_active: boolean
  deleted_at: string | null
}

export interface KaihItemUpsert {
  habit_key: string
  label: string
  points: number
  sort_order: number
  is_active: boolean
}

export interface KaihRecapRow {
  student_id: string
  nis: string | null
  name: string
  class_id: string | null
  class_name: string | null
  days_filled: number
  activity_count: number
  habit_count: number
  total_points: number
  status: 'filled' | 'empty'
}

export interface KaihDetailEntry {
  item_id: string
  habit_key: string | null
  label: string | null
  points: number | null
  value: number
}

export interface KaihDetailRow {
  id: string
  log_date: string
  note: string | null
  total_points: number
  filled_count: number
  entries: KaihDetailEntry[]
}

export async function fetchKaihHabits(): Promise<KaihHabitRow[]> {
  const { data, error } = await supabase
    .from('mutabaah_habits')
    .select('key, label, sort_order, is_active')
    .order('sort_order')
  if (error) throw error
  return (data ?? []) as KaihHabitRow[]
}

export async function fetchKaihItems(): Promise<KaihItem[]> {
  const { data, error } = await supabase
    .from('mutabaah_items')
    .select('id, habit_key, label, points, sort_order, is_active, deleted_at')
    .is('deleted_at', null)
    .order('habit_key')
    .order('sort_order')
  if (error) throw error
  return (data ?? []) as KaihItem[]
}

export async function createKaihItem(values: KaihItemUpsert): Promise<KaihItem> {
  const { data, error } = await supabase
    .from('mutabaah_items')
    .insert({
      habit_key: values.habit_key,
      label: values.label.trim(),
      points: values.points,
      sort_order: values.sort_order,
      is_active: values.is_active,
    })
    .select('id, habit_key, label, points, sort_order, is_active, deleted_at')
    .single()
  if (error) throw error
  return data as KaihItem
}

export async function updateKaihItem(id: string, values: KaihItemUpsert): Promise<void> {
  const { error } = await supabase
    .from('mutabaah_items')
    .update({
      habit_key: values.habit_key,
      label: values.label.trim(),
      points: values.points,
      sort_order: values.sort_order,
      is_active: values.is_active,
    })
    .eq('id', id)
  if (error) throw error
}

export async function deleteKaihItem(id: string): Promise<void> {
  const { error } = await supabase
    .from('mutabaah_items')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

/** Rekap per tanggal/kelas lewat RPC — semua santri aktif, termasuk belum mengisi. */
export async function fetchKaihRecap(params: {
  from: string
  to: string
  classId?: string | null
  search?: string | null
}): Promise<KaihRecapRow[]> {
  const { data, error } = await supabase.rpc('kaih_recap', {
    p_from: params.from,
    p_to: params.to,
    p_class_id: params.classId ?? null,
    p_search: params.search ?? null,
  })
  if (error) throw error
  return (data ?? []) as KaihRecapRow[]
}

export async function fetchKaihDetail(
  studentId: string,
  from: string,
  to: string,
): Promise<KaihDetailRow[]> {
  const { data, error } = await supabase.rpc('kaih_student_detail', {
    p_student_id: studentId,
    p_from: from,
    p_to: to,
  })
  if (error) throw error
  return (data ?? []) as KaihDetailRow[]
}

// ─── 2. Target tahfidz (tab Halaqah) ───────────────────────────────────────

export interface TahfidzTarget {
  id: string
  academic_year_id: string
  student_id: string | null
  class_id: string | null
  target_juz: number
  completed_juz: number[]
  note: string | null
  students?: { id: string; name: string } | null
  classes?: { id: string; name: string } | null
}

export interface TahfidzTargetUpsert {
  id?: string
  academic_year_id: string
  student_id: string | null
  class_id: string | null
  target_juz: number
  completed_juz: number[]
  note: string | null
}

export async function fetchTahfidzTargets(academicYearId: string): Promise<TahfidzTarget[]> {
  const { data, error } = await supabase
    .from('tahfidz_targets')
    .select(
      'id, academic_year_id, student_id, class_id, target_juz, completed_juz, note, students (id, name), classes (id, name)',
    )
    .eq('academic_year_id', academicYearId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as TahfidzTarget[]
}

export async function saveTahfidzTarget(value: TahfidzTargetUpsert): Promise<void> {
  const { id, ...rest } = value
  const { error } = id
    ? await supabase.from('tahfidz_targets').update(rest).eq('id', id)
    : await supabase.from('tahfidz_targets').insert(rest)
  if (error) throw error
}

// ─── 3. Prestasi santri (tab Santri) ───────────────────────────────────────

export interface Achievement {
  id: string
  student_id: string
  academic_year_id: string | null
  semester: string | null
  achievement_type: string | null
  title: string
  category: string
  level: string | null
  rank: string | null
  achieved_at: string
  organizer: string | null
  attachment_url: string | null
  note: string | null
  deleted_at: string | null
  students?: { id: string; name: string; nis?: string | null; class_id?: string | null; classes?: { name: string } | null } | null
}

export interface AchievementUpsert {
  student_id: string
  academic_year_id: string | null
  semester: string | null
  achievement_type: string | null
  title: string
  category: string
  level: string | null
  rank: string | null
  achieved_at: string
  organizer: string | null
  attachment_url: string | null
  note: string | null
}

export interface AchievementRecapFilters {
  academicYearId?: string | null
  semester?: string | null
  classId?: string | null
  achievementType?: string | null
  category?: string | null
  level?: string | null
  /** true = hanya baris terarsip (deleted_at terisi). */
  archived?: boolean
}

/** Batas baris rekap. Dipakai UI untuk memperingatkan daftar yang terpotong. */
export const ACHIEVEMENT_RECAP_LIMIT = 1000

export async function fetchAchievements(studentId: string): Promise<Achievement[]> {
  const { data, error } = await supabase
    .from('student_achievements')
    .select(
      'id, student_id, academic_year_id, semester, achievement_type, title, category, level, rank, achieved_at, organizer, attachment_url, note, deleted_at, students (id, name)',
    )
    .eq('student_id', studentId)
    .is('deleted_at', null)
    .order('achieved_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as Achievement[]
}

/** Rekap lintas santri/kelas/tahun. Pencarian teks dilakukan di tab agar
 *  jumlah baris mentah tetap bisa dipakai untuk peringatan terpotong. */
export async function fetchAchievementRecap(
  filters: AchievementRecapFilters = {},
): Promise<Achievement[]> {
  let q = supabase
    .from('student_achievements')
    .select(
      'id, student_id, academic_year_id, semester, achievement_type, title, category, level, rank, achieved_at, organizer, attachment_url, note, deleted_at, students!inner (id, name, nis, class_id, classes!students_class_id_fkey (name))',
    )
    .limit(ACHIEVEMENT_RECAP_LIMIT)

  // Arsip diurutkan menurut waktu diarsipkan: itu yang dicari saat memulihkan.
  q = filters.archived
    ? q.not('deleted_at', 'is', null).order('deleted_at', { ascending: false })
    : q.is('deleted_at', null).order('achieved_at', { ascending: false })

  if (filters.academicYearId) q = q.eq('academic_year_id', filters.academicYearId)
  if (filters.semester) q = q.eq('semester', filters.semester)
  if (filters.achievementType) q = q.eq('achievement_type', filters.achievementType)
  if (filters.category) q = q.eq('category', filters.category)
  if (filters.level) q = q.eq('level', filters.level)
  if (filters.classId) q = q.eq('students.class_id', filters.classId)

  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as unknown as Achievement[]
}

export async function createAchievement(value: AchievementUpsert): Promise<void> {
  const { error } = await supabase.from('student_achievements').insert(value)
  if (error) throw error
}

/**
 * Catat satu prestasi untuk beberapa santri sekaligus (lomba beregu/kelompok).
 * Satu baris per santri agar rekap, rapor, dan drawer santri tetap konsisten.
 */
export async function createAchievements(values: AchievementUpsert[]): Promise<void> {
  if (values.length === 0) return
  const { error } = await supabase.from('student_achievements').insert(values)
  if (error) throw error
}

export async function updateAchievement(id: string, value: AchievementUpsert): Promise<void> {
  const { error } = await supabase.from('student_achievements').update(value).eq('id', id)
  if (error) throw error
}

/** Arsip prestasi (soft delete) — tetap ada di DB dan bisa dipulihkan manual. */
export async function deleteAchievement(id: string): Promise<void> {
  await softDelete('student_achievements', id)
}

/**
 * Field bersama satu lomba. Dipakai aksi massal: hanya field yang benar-benar
 * diubah pengguna yang dikirim, sisanya tidak disentuh.
 */
export interface AchievementSharedPatch {
  title?: string
  category?: string
  achievement_type?: string | null
  level?: string | null
  rank?: string | null
  organizer?: string | null
  achieved_at?: string
  /** Null agar trigger `guard_year` menurunkan tahun dari `achieved_at`. */
  academic_year_id?: string | null
}

/** Arsipkan banyak prestasi sekaligus (satu baris per santri). */
export async function archiveAchievements(ids: string[]): Promise<void> {
  await softDeleteMany('student_achievements', ids)
}

/**
 * Pulihkan prestasi terarsip. Tetap melalui trigger `guard_year`: baris dari
 * tahun ajaran terkunci ditolak, sama seperti arsip/ubah.
 */
export async function restoreAchievements(ids: string[]): Promise<void> {
  if (ids.length === 0) return
  const { error } = await supabase
    .from('student_achievements')
    .update({ deleted_at: null })
    .in('id', ids)
  if (error) throw error
}

/**
 * Hapus permanen prestasi terarsip. Hanya boleh dipanggil dari mode arsip dan
 * untuk baris yang sudah soft-delete; gate `canDelete` ada di UI.
 */
export async function hardDeleteAchievements(ids: string[]): Promise<void> {
  await hardDeleteMany('student_achievements', ids)
}

/** Ubah field bersama pada banyak prestasi sekaligus. */
export async function updateAchievements(
  ids: string[],
  patch: AchievementSharedPatch,
): Promise<void> {
  if (ids.length === 0 || Object.keys(patch).length === 0) return
  const { error } = await supabase.from('student_achievements').update(patch).in('id', ids)
  if (error) throw error
}

// ─── 4. Kepulangan massal (tab Izin Keluar) ────────────────────────────────

export interface MassReturn {
  id: string
  academic_year_id: string | null
  title: string
  departure_at: string
  return_deadline: string
  class_ids: string[]
  note: string | null
}

export interface MassReturnUpsert {
  academic_year_id: string | null
  title: string
  departure_at: string
  return_deadline: string
  class_ids: string[]
  note: string | null
}

export async function fetchMassReturns(): Promise<MassReturn[]> {
  const { data, error } = await supabase
    .from('mass_returns')
    .select('id, academic_year_id, title, departure_at, return_deadline, class_ids, note')
    .is('deleted_at', null)
    .order('departure_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as MassReturn[]
}

export async function saveMassReturn(value: MassReturnUpsert, id?: string): Promise<void> {
  const { error } = id
    ? await supabase.from('mass_returns').update(value).eq('id', id)
    : await supabase.from('mass_returns').insert(value)
  if (error) throw error
}

/** Soft delete: baris tetap ada dan bisa dipulihkan. Jangan `delete()`. */
export async function deleteMassReturn(id: string): Promise<void> {
  await softDelete('mass_returns', id)
}

// ─── 5. Jurnal pengasuhan (tab Asrama) ─────────────────────────────────────

export interface CareJournal {
  id: string
  student_id: string
  dorm_id: string | null
  journal_date: string
  tone: string
  summary: string
  follow_up: string | null
  students?: { id: string; name: string; registration_code: string } | null
  dorms?: { id: string; name: string } | null
}

export interface CareJournalUpsert {
  student_id: string
  dorm_id: string | null
  journal_date: string
  tone: string
  summary: string
  follow_up: string | null
}

export async function fetchCareJournals(params: {
  from: string
  to: string
  studentId?: string
}): Promise<CareJournal[]> {
  let q = supabase
    .from('care_journals')
    .select(
      'id, student_id, dorm_id, journal_date, tone, summary, follow_up, students (id, name, registration_code), dorms (id, name)',
    )
    .gte('journal_date', params.from)
    .lte('journal_date', params.to)
    .order('journal_date', { ascending: false })
  if (params.studentId) q = q.eq('student_id', params.studentId)
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as unknown as CareJournal[]
}

export async function saveCareJournal(value: CareJournalUpsert, id?: string): Promise<void> {
  const { error } = id
    ? await supabase.from('care_journals').update(value).eq('id', id)
    : await supabase.from('care_journals').insert(value)
  if (error) throw error
}

export async function deleteCareJournal(id: string): Promise<void> {
  const { error } = await supabase.from('care_journals').delete().eq('id', id)
  if (error) throw error
}
