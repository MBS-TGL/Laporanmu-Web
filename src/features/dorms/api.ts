import dayjs from 'dayjs'
import { supabase } from '../../lib/supabase'
import type {
  DistribAssignment,
  Dorm,
  DormFilters,
  DormFormValues,
  DormHistoryRow,
  DormInspection,
  DormInspectionValues,
  DormPiket,
  DormRole,
  DormRoom,
  Placement,
  PlacementFilters,
} from './types'

const SELECT_STR = '*, musyrif:employees!dorms_musyrif_id_fkey(name)'

// Kamar volumenya kecil (puluhan) — fetch tanpa pagination supaya statistik
// (jumlah penuh, okupansi global) akurat dan filter lanjutan dihitung di klien
export async function fetchDorms(filters: DormFilters): Promise<Dorm[]> {
  let query = supabase
    .from('dorms')
    .select(SELECT_STR)
    .is('deleted_at', null)
    .order('name', { ascending: true })
    .limit(200)

  if (filters.search) query = query.ilike('name', `%${filters.search}%`)
  if (filters.gender) query = query.eq('gender', filters.gender)
  if (filters.status) query = query.eq('status', filters.status)

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as unknown as Dorm[]
}

function payload(values: DormFormValues) {
  return {
    name: values.name,
    gender: values.gender ?? null,
    capacity: values.capacity,
    musyrif_id: values.musyrif_id || null,
    status: values.status,
    building: values.building?.trim() || null,
    floor: values.floor?.trim() || null,
  }
}

export async function createDorm(values: DormFormValues): Promise<Dorm> {
  const { data, error } = await supabase
    .from('dorms')
    .insert(payload(values))
    .select('*')
    .single()

  if (error) throw error
  return data as Dorm
}

export async function updateDorm(id: string, values: DormFormValues): Promise<Dorm> {
  const { data, error } = await supabase
    .from('dorms')
    .update(payload(values))
    .eq('id', id)
    .select('*')
    .single()

  if (error) throw error
  return data as Dorm
}

export async function softDeleteDorm(id: string): Promise<void> {
  // Kosongkan dulu penempatan penghuni agar tidak ada santri
  // yang menunjuk kamar yang sudah terhapus
  const { error: unassignError } = await supabase
    .from('students')
    .update({ dorm_id: null })
    .eq('dorm_id', id)
  if (unassignError) throw unassignError

  const { error } = await supabase
    .from('dorms')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

// ------------------------------------------------------------
// Import bulk — insert array sekaligus; bila batch gagal, fallback
// per-baris agar baris yang bermasalah bisa dilaporkan satu per satu
// ------------------------------------------------------------
export interface BulkCreateResult {
  inserted: number
  failed: { name: string; error: string }[]
}

export async function bulkCreateDorms(values: DormFormValues[]): Promise<BulkCreateResult> {
  if (values.length === 0) return { inserted: 0, failed: [] }
  const { error } = await supabase.from('dorms').insert(values.map(payload))
  if (!error) return { inserted: values.length, failed: [] }

  const failed: BulkCreateResult['failed'] = []
  let inserted = 0
  for (const value of values) {
    const { error: rowError } = await supabase.from('dorms').insert(payload(value))
    if (rowError) failed.push({ name: value.name, error: rowError.message })
    else inserted++
  }
  return { inserted, failed }
}

// ------------------------------------------------------------
// Distribusi otomatis — satu update .in() per kamar tujuan
// ------------------------------------------------------------
export async function distributeApply(assignments: DistribAssignment[]): Promise<number> {
  let moved = 0
  for (const { roomId, studentIds } of assignments) {
    const { error } = await supabase.from('students').update({ dorm_id: roomId }).in('id', studentIds)
    if (error) throw error
    moved += studentIds.length
  }
  return moved
}

// ------------------------------------------------------------
// Kamar + okupansi (untuk modal penempatan & drawer detail)
// ------------------------------------------------------------
export async function fetchDormRooms(): Promise<DormRoom[]> {
  const { data, error } = await supabase
    .from('dorms')
    .select('id, name, gender, capacity, status')
    .is('deleted_at', null)
    .neq('status', 'inactive')
    .order('name', { ascending: true })
  if (error) throw error

  const { data: occupancy, error: occError } = await supabase
    .from('dorm_occupancy')
    .select('dorm_id, occupied')
  if (occError) throw occError

  const occupiedMap = new Map((occupancy ?? []).map((o) => [o.dorm_id, o.occupied as number]))
  return ((data ?? []) as Omit<DormRoom, 'occupied'>[]).map((room) => ({
    ...room,
    occupied: occupiedMap.get(room.id) ?? 0,
  }))
}

// ------------------------------------------------------------
// Penempatan santri (join kelas & asrama)
// ------------------------------------------------------------
// hint FK wajib sejak 0018 — students punya 2 FK ke classes (class_id & last_class_id)
const PLACEMENT_SELECT =
  'id, name, gender, class_id, classes!students_class_id_fkey(name), dorm_id, dorm_role, dorms(name)'

export async function fetchPlacements(
  filters: PlacementFilters,
): Promise<{ data: Placement[]; total: number }> {
  let query = supabase
    .from('students')
    .select(PLACEMENT_SELECT, { count: 'exact' })
    .is('deleted_at', null)

  if (filters.search) query = query.ilike('name', `%${filters.search}%`)
  if (filters.gender) query = query.eq('gender', filters.gender)
  if (filters.classId) query = query.eq('class_id', filters.classId)
  if (filters.placement === 'unassigned') query = query.is('dorm_id', null)
  if (filters.placement === 'assigned') query = query.not('dorm_id', 'is', null)

  const from = (filters.page - 1) * filters.pageSize
  const { data, count, error } = await query
    .order('name', { ascending: true })
    .range(from, from + filters.pageSize - 1)
  if (error) throw error
  return { data: (data ?? []) as unknown as Placement[], total: count ?? 0 }
}

/** Semua santri aktif — opsi modal penempatan (pola PhotoModal) */
export async function fetchPlacementOptions(): Promise<Placement[]> {
  const { data, error } = await supabase
    .from('students')
    .select(PLACEMENT_SELECT)
    .is('deleted_at', null)
    .order('name', { ascending: true })
    .limit(1000)
  if (error) throw error
  return (data ?? []) as unknown as Placement[]
}

export async function fetchPlacementCounts(): Promise<{ assigned: number; unassigned: number }> {
  const [assignedRes, unassignedRes] = await Promise.all([
    supabase
      .from('students')
      .select('id', { count: 'exact', head: true })
      .is('deleted_at', null)
      .not('dorm_id', 'is', null),
    supabase
      .from('students')
      .select('id', { count: 'exact', head: true })
      .is('deleted_at', null)
      .is('dorm_id', null),
  ])
  if (assignedRes.error) throw assignedRes.error
  if (unassignedRes.error) throw unassignedRes.error
  return { assigned: assignedRes.count ?? 0, unassigned: unassignedRes.count ?? 0 }
}

/** Penghuni satu kamar (drawer detail) */
export async function fetchDormResidents(dormId: string): Promise<Placement[]> {
  const { data, error } = await supabase
    .from('students')
    .select(PLACEMENT_SELECT)
    .is('deleted_at', null)
    .eq('dorm_id', dormId)
    .order('name', { ascending: true })
    .limit(200)
  if (!error) return (data ?? []) as unknown as Placement[]

  // Sebelum migrasi 0163 jalan, kolom dorm_role belum ada — tetap tampilkan
  // penghuni tanpa peran daripada drawer gagal total.
  const fallback = await supabase
    .from('students')
    .select('id, name, gender, class_id, classes!students_class_id_fkey(name), dorm_id, dorms(name)')
    .is('deleted_at', null)
    .eq('dorm_id', dormId)
    .order('name', { ascending: true })
    .limit(200)
  if (fallback.error) throw error
  return (fallback.data ?? []) as unknown as Placement[]
}

export async function assignStudents(ids: string[], dormId: string | null): Promise<void> {
  if (ids.length === 0) return
  const { error } = await supabase.from('students').update({ dorm_id: dormId }).in('id', ids)
  if (error) throw error
}

// ------------------------------------------------------------
// Pengurus kamar (ketua kamar / mudabbir) — peran pada santri penghuni
// ------------------------------------------------------------
export interface DormLeaderRow {
  id: string
  name: string
  dorm_id: string
  dorm_role: DormRole
}

/** Semua pengurus kamar lintas kamar — untuk kolom tabel & ekspor. */
export async function fetchDormLeaders(): Promise<DormLeaderRow[]> {
  const { data, error } = await supabase
    .from('students')
    .select('id, name, dorm_id, dorm_role')
    .is('deleted_at', null)
    .not('dorm_id', 'is', null)
    .not('dorm_role', 'is', null)
    .order('name', { ascending: true })
    .limit(500)
  if (error) throw error
  return (data ?? []) as DormLeaderRow[]
}

/** Ganti peran pengurus (beberapa baris sekaligus) untuk kamar tertentu. */
export async function setDormRoles(
  dormId: string,
  changes: { id: string; role: DormRole | null }[],
): Promise<void> {
  for (const change of changes) {
    const { error } = await supabase
      .from('students')
      .update({ dorm_role: change.role })
      .eq('id', change.id)
      .eq('dorm_id', dormId)
    if (error) throw error
  }
}

/**
 * Tukar kamar dua santri. Trigger `trg_students_dorm_history` mencatat
 * dua perpindahan ini ke riwayat penempatan.
 */
export async function swapStudentsDorm(studentA: string, studentB: string): Promise<void> {
  if (studentA === studentB) throw new Error('Pilih dua santri yang berbeda')
  const { data, error } = await supabase
    .from('students')
    .select('id, dorm_id, name')
    .in('id', [studentA, studentB])
  if (error) throw error
  const a = data?.find((row) => row.id === studentA)
  const b = data?.find((row) => row.id === studentB)
  if (!a || !b) throw new Error('Santri tidak ditemukan')
  if ((a.dorm_id ?? null) === (b.dorm_id ?? null)) {
    throw new Error('Kedua santri berada di kamar yang sama')
  }

  const first = await supabase.from('students').update({ dorm_id: b.dorm_id }).eq('id', a.id)
  if (first.error) throw first.error
  const second = await supabase.from('students').update({ dorm_id: a.dorm_id }).eq('id', b.id)
  if (second.error) throw second.error
}

// ------------------------------------------------------------
// Riwayat penempatan
// ------------------------------------------------------------
export async function fetchPlacementHistory(): Promise<DormHistoryRow[]> {
  const { data, error } = await supabase
    .from('dorm_placement_history')
    .select(
      'id, student_id, from_dorm_id, to_dorm_id, actor_name, created_at, student:students!dorm_placement_history_student_id_fkey(name), from_dorm:dorms!dorm_placement_history_from_dorm_id_fkey(name), to_dorm:dorms!dorm_placement_history_to_dorm_id_fkey(name)',
    )
    .order('created_at', { ascending: false })
    .limit(300)
  if (error) throw error
  return (data ?? []) as unknown as DormHistoryRow[]
}

// ------------------------------------------------------------
// Inspeksi kamar
// ------------------------------------------------------------
export async function fetchDormInspections(): Promise<DormInspection[]> {
  const { data, error } = await supabase
    .from('dorm_inspections')
    .select('id, dorm_id, inspected_at, cleanliness, tidiness, discipline, note, inspector_id, inspector_name, created_at, dorm:dorms!dorm_inspections_dorm_id_fkey(name)')
    .order('inspected_at', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(300)
  if (error) throw error
  return (data ?? []) as unknown as DormInspection[]
}

export async function createDormInspection(
  values: DormInspectionValues,
  inspector: { id: string | null; name: string | null },
): Promise<void> {
  const { error } = await supabase.from('dorm_inspections').insert({
    dorm_id: values.dorm_id,
    inspected_at: values.inspected_at,
    cleanliness: values.cleanliness,
    tidiness: values.tidiness,
    discipline: values.discipline,
    note: values.note.trim(),
    inspector_id: inspector.id,
    inspector_name: inspector.name,
  })
  if (error) throw error
}

export async function deleteDormInspection(id: string): Promise<void> {
  const { error } = await supabase.from('dorm_inspections').delete().eq('id', id)
  if (error) throw error
}

// ------------------------------------------------------------
// Piket mingguan kamar
// ------------------------------------------------------------
export async function fetchDormPiket(): Promise<DormPiket[]> {
  const { data, error } = await supabase
    .from('dorm_piket')
    .select(
      'id, dorm_id, weekday, student_id, student:students!dorm_piket_student_id_fkey(name), dorm:dorms!dorm_piket_dorm_id_fkey(name)',
    )
    .order('weekday', { ascending: true })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as DormPiket[]
}

/** Ganti seluruh petugas piket untuk satu kamar & satu hari (bisa banyak orang). */
export async function setDormPiketDay(
  dormId: string,
  weekday: number,
  studentIds: string[],
): Promise<void> {
  const { data, error } = await supabase
    .from('dorm_piket')
    .select('id, student_id')
    .eq('dorm_id', dormId)
    .eq('weekday', weekday)
  if (error) throw error

  const existing = (data ?? []) as { id: string; student_id: string }[]
  const wanted = new Set(studentIds)
  const toDelete = existing.filter((row) => !wanted.has(row.student_id)).map((row) => row.id)
  const existingStudents = new Set(existing.map((row) => row.student_id))
  const toInsert = studentIds.filter((id) => !existingStudents.has(id))

  if (toDelete.length > 0) {
    const del = await supabase.from('dorm_piket').delete().in('id', toDelete)
    if (del.error) throw del.error
  }
  if (toInsert.length > 0) {
    const ins = await supabase
      .from('dorm_piket')
      .insert(toInsert.map((student_id) => ({ dorm_id: dormId, weekday, student_id })))
    if (ins.error) throw ins.error
  }
}

/** Semua santri sesuai filter tab penempatan, tanpa pagination — untuk export CSV */
export async function fetchPlacementsForExport(
  filters: Omit<PlacementFilters, 'page' | 'pageSize'>,
): Promise<Placement[]> {
  let query = supabase
    .from('students')
    .select(PLACEMENT_SELECT)
    .is('deleted_at', null)

  if (filters.search) query = query.ilike('name', `%${filters.search}%`)
  if (filters.gender) query = query.eq('gender', filters.gender)
  if (filters.classId) query = query.eq('class_id', filters.classId)
  if (filters.placement === 'unassigned') query = query.is('dorm_id', null)
  if (filters.placement === 'assigned') query = query.not('dorm_id', 'is', null)

  const { data, error } = await query.order('name', { ascending: true }).limit(2000)
  if (error) throw error
  return (data ?? []) as unknown as Placement[]
}

/** Hanya id penghuni satu kamar — untuk aksi "kosongkan kamar" */
export async function fetchDormResidentIds(dormId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('students')
    .select('id')
    .is('deleted_at', null)
    .eq('dorm_id', dormId)
  if (error) throw error
  return (data ?? []).map((r) => r.id as string)
}

// ------------------------------------------------------------
// Export Excel (konvensi gate/attendance: lazy import('xlsx'))
// ------------------------------------------------------------
export interface DormExportRow {
  name: string
  gender: string | null
  capacity: number
  occupied: number
  musyrifName: string | null
  leaders: string
  building: string
  floor: string
  status: string
}

export async function downloadDormsXlsx(rows: DormExportRow[]): Promise<void> {
  const XLSX = await import('xlsx')
  const sheet = XLSX.utils.json_to_sheet(
    rows.map((d) => ({
      Kamar: d.name,
      Gedung: d.building,
      Lantai: d.floor,
      Gender: d.gender ?? '',
      Kapasitas: d.capacity,
      Terisi: d.occupied,
      'Okupansi %':
        d.capacity > 0 ? Math.round((d.occupied / d.capacity) * 100) : 0,
      Musyrif: d.musyrifName ?? '',
      Pengurus: d.leaders,
      Status: d.status,
    })),
  )
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, 'Kamar')
  XLSX.writeFile(book, `asrama-${dayjs().format('YYYY-MM-DD')}.xlsx`)
}

export async function downloadPlacementsXlsx(rows: Placement[]): Promise<void> {
  const XLSX = await import('xlsx')
  const sheet = XLSX.utils.json_to_sheet(
    rows.map((p) => ({
      'Nama Santri': p.name,
      Kelas: p.classes?.name ?? '',
      Gender: p.gender ?? '',
      Asrama: p.dorms?.name ?? '',
    })),
  )
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, 'Penempatan')
  XLSX.writeFile(book, `penempatan-santri-${dayjs().format('YYYY-MM-DD')}.xlsx`)
}

export async function fetchClassesBrief(): Promise<{ id: string; name: string }[]> {
  const { data, error } = await supabase
    .from('classes')
    .select('id, name')
    .is('deleted_at', null)
    .order('name', { ascending: true })
  if (error) throw error
  return (data ?? []) as { id: string; name: string }[]
}
