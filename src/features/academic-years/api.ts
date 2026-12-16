import { supabase } from '../../lib/supabase'
import { softDelete, softDeleteMany } from '../../shared/api/crud'
import type {
  AcademicYear,
  AcademicYearFilters,
  TimeSlot,
  SlotFormValues,
  YearFormValues,
} from './types'
import { YEAR_USAGE_FALLBACK, getYearUsageMeta, isYearUsageSoftDelete, type YearUsageRow } from './yearUsage'
import { emptyUsageLookups, type UsageLookups } from './yearUsageRecords'

export async function fetchAcademicYears(
  filters: AcademicYearFilters,
): Promise<{ data: AcademicYear[]; total: number }> {
  const { search, page, pageSize } = filters
  const from = (page - 1) * pageSize

  let query = supabase
    .from('academic_years')
    .select('*', { count: 'exact' })
    .is('deleted_at', null)

  if (search) query = query.ilike('name', `%${search}%`)

  const { data, count, error } = await query
    .order('created_at', { ascending: false })
    .range(from, from + pageSize - 1)

  if (error) throw error
  return { data: (data ?? []) as AcademicYear[], total: count ?? 0 }
}

export async function createAcademicYear(values: YearFormValues): Promise<AcademicYear> {
  const { data, error } = await supabase
    .from('academic_years')
    .insert({
      name: values.name,
      semester: values.semester,
      start_date: values.start_date || null,
      end_date: values.end_date || null,
      curriculum: values.curriculum || null,
      description: values.description?.trim() || null,
      notes: values.notes?.trim() || null,
      is_active: values.makeActive ?? false,
    })
    .select('*')
    .single()

  if (error) throw error
  return data as AcademicYear
}

export interface YearImportInput {
  name: string
  semester: 'Odd' | 'Even'
  start_date: string | null
  end_date: string | null
  curriculum: string | null
  description: string | null
}

export async function importAcademicYears(rows: YearImportInput[]): Promise<number> {
  if (rows.length === 0) return 0
  const { data, error } = await supabase
    .from('academic_years')
    .insert(rows.map((row) => ({ ...row, is_active: false })))
    .select('id')
  if (error) throw error
  return data?.length ?? 0
}

export async function updateAcademicYear(
  id: string,
  values: YearFormValues,
): Promise<AcademicYear> {
  const { data, error } = await supabase
    .from('academic_years')
    .update({
      name: values.name,
      semester: values.semester,
      start_date: values.start_date || null,
      end_date: values.end_date || null,
      curriculum: values.curriculum || null,
      description: values.description?.trim() || null,
      notes: values.notes?.trim() || null,
    })
    .eq('id', id)
    .select('*')
    .single()

  if (error) throw error
  return data as AcademicYear
}

export async function softDeleteAcademicYear(id: string): Promise<void> {
  return softDelete('academic_years', id)
}

export async function softDeleteAcademicYears(ids: string[]): Promise<void> {
  return softDeleteMany('academic_years', ids)
}

export async function lockAcademicYear(id: string): Promise<void> {
  const { error } = await supabase.rpc('lock_academic_year', { p_id: id })
  if (error) throw error
}

export async function unlockAcademicYear(id: string): Promise<void> {
  const { error } = await supabase.rpc('unlock_academic_year', { p_id: id })
  if (error) throw error
}

async function runYearAction(
  ids: string[],
  action: (id: string) => Promise<void>,
): Promise<{ done: number; failures: string[] }> {
  let done = 0
  const failures: string[] = []
  for (const id of ids) {
    try {
      await action(id)
      done += 1
    } catch (error) {
      failures.push(error instanceof Error ? error.message : 'Gagal')
    }
  }
  return { done, failures }
}

export async function lockAcademicYears(ids: string[]) {
  return runYearAction(ids, lockAcademicYear)
}

export async function unlockAcademicYears(ids: string[]) {
  return runYearAction(ids, unlockAcademicYear)
}

/** Nonaktifkan semua tahun lain, lalu aktifkan target (urutan sama seperti legacy). */
export async function setActiveAcademicYear(id: string): Promise<void> {
  const deactivate = await supabase
    .from('academic_years')
    .update({ is_active: false })
    .neq('id', id)
  if (deactivate.error) throw deactivate.error

  const activate = await supabase
    .from('academic_years')
    .update({ is_active: true })
    .eq('id', id)
  if (activate.error) throw activate.error
}

// ─── Rekap data terkait ─────────────────────────────────────────────────────

export async function fetchAcademicYearUsage(
  yearId: string,
): Promise<{ rows: YearUsageRow[]; partial: boolean }> {
  try {
    const { data, error } = await supabase.rpc('academic_year_usage', { p_year_id: yearId })
    if (error) throw error
    const rows = ((data ?? []) as { table_name: string; row_count: number | string }[]).map(
      (row) => ({ table_name: row.table_name, row_count: Number(row.row_count) || 0 }),
    )
    return { rows, partial: false }
  } catch {
    const results = await Promise.all(
      YEAR_USAGE_FALLBACK.map(async ({ table, softDelete: hasSoftDelete }) => {
        let query = supabase
          .from(table)
          .select('*', { count: 'exact', head: true })
          .eq('academic_year_id', yearId)
        if (hasSoftDelete) query = query.is('deleted_at', null)
        const { count, error } = await query
        if (error) throw error
        return { table_name: table, row_count: count ?? 0 }
      }),
    )
    return { rows: results, partial: true }
  }
}

export interface YearUsageRecordsPage {
  rows: Record<string, unknown>[]
  total: number
  lookups: UsageLookups
}

function collectRelationIds(rows: Record<string, unknown>[], keys: string[]): string[] {
  const ids = new Set<string>()
  for (const row of rows) {
    for (const key of keys) {
      const value = row[key]
      if (typeof value === 'string' && value) ids.add(value)
    }
  }
  return [...ids]
}

async function fetchLookupMap(
  table: string,
  ids: string[],
  labelColumn: string,
): Promise<Record<string, string>> {
  if (ids.length === 0) return {}
  const { data, error } = await supabase.from(table).select(`id, ${labelColumn}`).in('id', ids)
  if (error) return {}
  const map: Record<string, string> = {}
  for (const row of ((data ?? []) as unknown) as Record<string, unknown>[]) {
    const id = row.id
    const label = row[labelColumn]
    if (typeof id === 'string' && label != null && String(label).trim() !== '') {
      map[id] = String(label)
    }
  }
  return map
}

async function fetchUsageLookups(rows: Record<string, unknown>[]): Promise<UsageLookups> {
  const [students, classes, employees, subjects, books, inventory, positions] = await Promise.all([
    fetchLookupMap('students', collectRelationIds(rows, ['student_id']), 'name'),
    fetchLookupMap('classes', collectRelationIds(rows, ['class_id']), 'name'),
    fetchLookupMap(
      'employees',
      collectRelationIds(rows, ['employee_id', 'teacher_id', 'supervisor_id', 'homeroom_teacher_id']),
      'name',
    ),
    fetchLookupMap('subjects', collectRelationIds(rows, ['subject_id']), 'name'),
    fetchLookupMap('books', collectRelationIds(rows, ['book_id']), 'title'),
    fetchLookupMap(
      'inventory_items',
      collectRelationIds(rows, ['item_id', 'inventory_item_id']),
      'name',
    ),
    fetchLookupMap('positions', collectRelationIds(rows, ['position_id']), 'name'),
  ])
  return { ...emptyUsageLookups(), students, classes, employees, subjects, books, inventory, positions }
}

export async function fetchAcademicYearUsageRecords(
  yearId: string,
  table: string,
  page: number,
  pageSize = 20,
): Promise<YearUsageRecordsPage> {
  if (!getYearUsageMeta(table)) throw new Error('Jenis data tidak dikenal')

  let query = supabase
    .from(table)
    .select('*', { count: 'exact' })
    .eq('academic_year_id', yearId)
  if (isYearUsageSoftDelete(table)) query = query.is('deleted_at', null)

  const from = (page - 1) * pageSize
  const { data, count, error } = await query
    .order('created_at', { ascending: false })
    .range(from, from + pageSize - 1)
  if (error) throw error

  const rows = ((data ?? []) as unknown) as Record<string, unknown>[]
  const lookups = await fetchUsageLookups(rows)
  return { rows, total: count ?? 0, lookups }
}

// ─── Slot Jam (time_slots) ──────────────────────────────────────────────────

export async function fetchTimeSlots(academicYearId: string): Promise<TimeSlot[]> {
  const { data, error } = await supabase
    .from('time_slots')
    .select('*')
    .eq('academic_year_id', academicYearId)
    .is('deleted_at', null)
    .order('sort_order')
    .order('start_time')
  if (error) throw error
  return (data ?? []) as TimeSlot[]
}

export async function createTimeSlot(
  academicYearId: string,
  values: SlotFormValues,
): Promise<TimeSlot> {
  const { data, error } = await supabase
    .from('time_slots')
    .insert({ academic_year_id: academicYearId, ...values })
    .select('*')
    .single()
  if (error) throw error
  return data as TimeSlot
}

export async function updateTimeSlot(id: string, values: SlotFormValues): Promise<TimeSlot> {
  const { data, error } = await supabase
    .from('time_slots')
    .update(values)
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data as TimeSlot
}

export async function softDeleteTimeSlot(id: string): Promise<void> {
  return softDelete('time_slots', id)
}

export async function softDeleteTimeSlots(ids: string[]): Promise<void> {
  return softDeleteMany('time_slots', ids)
}

/**
 * Buat slot standar sekali klik, mengikuti struktur hari pondok:
 * Sholat Dhuha → Upacara/Apel → Jam 1–5 → Istirahat & Dzuhur di tengah →
 * Jam 6–7 → Tahfidz → Sholat Ashar (07.00–15.30, 7 jam KBM).
 */
export async function createDefaultTimeSlots(academicYearId: string): Promise<number> {
  const preset = [
    { name: 'Sholat Dhuha', start_time: '07:00', end_time: '07:30', sort_order: 1, is_break: true },
    { name: 'Upacara / Apel', start_time: '07:30', end_time: '08:10', sort_order: 2, is_break: true },
    { name: 'Jam Ke-1', start_time: '08:10', end_time: '08:50', sort_order: 3, is_break: false },
    { name: 'Jam Ke-2', start_time: '08:50', end_time: '09:30', sort_order: 4, is_break: false },
    { name: 'Istirahat', start_time: '09:30', end_time: '09:45', sort_order: 5, is_break: true },
    { name: 'Jam Ke-3', start_time: '09:45', end_time: '10:25', sort_order: 6, is_break: false },
    { name: 'Jam Ke-4', start_time: '10:25', end_time: '11:05', sort_order: 7, is_break: false },
    { name: 'Jam Ke-5', start_time: '11:05', end_time: '11:45', sort_order: 8, is_break: false },
    { name: 'Dzuhur + Istirahat', start_time: '11:45', end_time: '12:45', sort_order: 9, is_break: true },
    { name: 'Jam Ke-6', start_time: '12:45', end_time: '13:25', sort_order: 10, is_break: false },
    { name: 'Jam Ke-7', start_time: '13:25', end_time: '14:05', sort_order: 11, is_break: false },
    { name: 'Tahfidz', start_time: '14:05', end_time: '14:40', sort_order: 12, is_break: true },
    { name: 'Sholat Ashar', start_time: '14:40', end_time: '15:30', sort_order: 13, is_break: true },
  ]
  const { error } = await supabase
    .from('time_slots')
    .insert(preset.map((p) => ({ ...p, academic_year_id: academicYearId })))
  if (error) throw error
  return preset.length
}

