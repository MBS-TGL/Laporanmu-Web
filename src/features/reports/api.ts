import dayjs from 'dayjs'
import { supabase } from '../../lib/supabase'
import { attendanceDates } from './attendanceDays'
import type {
  AttendanceExportRow,
  ClassSummaryRow,
  DapodikExportRow,
  PointExportRow,
  ReportFilters,
  SppExportRow,
  TahfidzExportRow,
} from './types'

interface PageResult<T> {
  data: T[] | null
  error: { message: string } | null
}

async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<PageResult<T>>,
): Promise<T[]> {
  const pageSize = 1000
  const all: T[] = []
  let offset = 0

  for (;;) {
    const result = (await fetchPage(offset, offset + pageSize - 1)) as PageResult<T>
    if (result.error) throw new Error(result.error.message)
    const rows = result.data ?? []
    all.push(...rows)
    if (rows.length < pageSize || offset >= 50_000) break
    offset += pageSize
  }

  return all
}

const inClassFilter = (classIds: string[], classId: string | null) =>
  classIds.length === 0 || (classId !== null && classIds.includes(classId))

interface StudentEmbed {
  name: string
  class_id: string | null
  classes: { name: string } | null
}

type StudentEmbedValue = StudentEmbed | StudentEmbed[] | null

function firstStudent(value: StudentEmbedValue): StudentEmbed | null {
  if (Array.isArray(value)) return value[0] ?? null
  return value
}

export async function fetchClassReportSummary(filters: ReportFilters): Promise<ClassSummaryRow[]> {
  const { data, error } = await supabase.rpc('class_report_summary', {
    p_from: filters.from,
    p_to: filters.to,
    p_class_ids: filters.classIds.length > 0 ? filters.classIds : null,
  })
  if (error) throw error
  return (data ?? []) as ClassSummaryRow[]
}

interface AttendanceRecord {
  student_id: string
  /** Kelas saat absensi dicatat — dipakai agar rekap historis tetap akurat. */
  class_id: string | null
  year: number
  month: number
  days: Record<string, string> | null
  students: StudentEmbedValue
}

export async function fetchAttendanceExportRows(
  filters: ReportFilters,
): Promise<AttendanceExportRow[]> {
  const fromYear = dayjs(filters.from).year()
  const toYear = dayjs(filters.to).year()
  const records = await fetchAllPages<AttendanceRecord>((from, to) =>
    supabase
      .from('student_attendance')
      .select(
        'student_id, class_id, year, month, days, students!inner(name, class_id, classes!students_class_id_fkey(name))',
      )
      .gte('year', fromYear)
      .lte('year', toYear)
      .order('year')
      .order('month')
      .order('student_id')
      .range(from, to) as unknown as PromiseLike<PageResult<AttendanceRecord>>,
  )

  const start = dayjs(filters.from)
  const end = dayjs(filters.to)
  const map = new Map<string, AttendanceExportRow>()

  for (const record of records) {
    const student = firstStudent(record.students)
    if (!student || !inClassFilter(filters.classIds, record.class_id)) continue

    const row =
      map.get(record.student_id) ??
      ({
        student_name: student.name,
        class_name: student.classes?.name ?? null,
        hadir: 0,
        sakit: 0,
        izin: 0,
        alpa: 0,
        pulang: 0,
      } satisfies AttendanceExportRow)

    for (const { date, status } of attendanceDates(record.year, record.month, record.days)) {
      if (date.isBefore(start, 'day') || date.isAfter(end, 'day')) continue
      if (status === 'H') row.hadir += 1
      else if (status === 'S') row.sakit += 1
      else if (status === 'I') row.izin += 1
      else if (status === 'A') row.alpa += 1
      else if (status === 'P') row.pulang += 1
    }

    map.set(record.student_id, row)
  }

  return [...map.values()]
    .filter((row) => row.hadir + row.sakit + row.izin + row.alpa + row.pulang > 0)
    .sort((a, b) => a.class_name?.localeCompare(b.class_name ?? '') || a.student_name.localeCompare(b.student_name))
}

interface PointRecord {
  student_id: string
  points: number
  students: StudentEmbedValue
}

export async function fetchPointExportRows(filters: ReportFilters): Promise<PointExportRow[]> {
  const records = await fetchAllPages<PointRecord>((from, to) =>
    supabase
      .from('reports')
      .select('student_id, points, students!inner(name, class_id, classes!students_class_id_fkey(name))')
      .gte('reported_at', `${filters.from}T00:00:00`)
      .lte('reported_at', `${filters.to}T23:59:59`)
      .order('reported_at')
      .range(from, to) as unknown as PromiseLike<PageResult<PointRecord>>,
  )

  const map = new Map<string, PointExportRow>()
  for (const record of records) {
    const student = firstStudent(record.students)
    if (!student || !inClassFilter(filters.classIds, student.class_id)) continue
    const row =
      map.get(record.student_id) ??
      ({
        student_name: student.name,
        class_name: student.classes?.name ?? null,
        points_net: 0,
        entries: 0,
      } satisfies PointExportRow)
    row.points_net += record.points
    row.entries += 1
    map.set(record.student_id, row)
  }

  return [...map.values()].sort(
    (a, b) => a.class_name?.localeCompare(b.class_name ?? '') || a.student_name.localeCompare(b.student_name),
  )
}

interface SppPaymentRecord {
  amount: number
}

interface SppRecord {
  student_id: string
  amount: number
  due_date: string | null
  created_at: string
  students: StudentEmbedValue
  spp_payments: SppPaymentRecord[] | null
}

export async function fetchSppExportRows(filters: ReportFilters): Promise<SppExportRow[]> {
  const records = await fetchAllPages<SppRecord>((from, to) =>
    supabase
      .from('spp_obligations')
      .select(
        'student_id, amount, due_date, created_at, students!inner(name, class_id, classes!students_class_id_fkey(name)), spp_payments(amount)',
      )
      .is('deleted_at', null)
      .order('created_at')
      .range(from, to) as unknown as PromiseLike<PageResult<SppRecord>>,
  )

  const map = new Map<string, SppExportRow>()
  for (const record of records) {
    const student = firstStudent(record.students)
    if (!student || !inClassFilter(filters.classIds, student.class_id)) continue

    const due = record.due_date ?? record.created_at.slice(0, 10)
    if (due < filters.from || due > filters.to) continue

    const row =
      map.get(record.student_id) ??
      ({
        student_name: student.name,
        class_name: student.classes?.name ?? null,
        billed: 0,
        paid: 0,
        outstanding: 0,
      } satisfies SppExportRow)

    row.billed += record.amount
    row.paid += (record.spp_payments ?? []).reduce((sum, payment) => sum + payment.amount, 0)
    row.outstanding = Math.max(row.billed - row.paid, 0)
    map.set(record.student_id, row)
  }

  return [...map.values()].sort(
    (a, b) => a.class_name?.localeCompare(b.class_name ?? '') || a.student_name.localeCompare(b.student_name),
  )
}

interface TahfidzRecord {
  student_id: string
  students: StudentEmbedValue
}

export async function fetchTahfidzExportRows(
  filters: ReportFilters,
): Promise<TahfidzExportRow[]> {
  const records = await fetchAllPages<TahfidzRecord>((from, to) =>
    supabase
      .from('tahfidz_records')
      .select('student_id, students!inner(name, class_id, classes!students_class_id_fkey(name))')
      .is('deleted_at', null)
      .gte('recorded_at', filters.from)
      .lte('recorded_at', filters.to)
      .order('recorded_at')
      .range(from, to) as unknown as PromiseLike<PageResult<TahfidzRecord>>,
  )

  const map = new Map<string, TahfidzExportRow>()
  for (const record of records) {
    const student = firstStudent(record.students)
    if (!student || !inClassFilter(filters.classIds, student.class_id)) continue
    const row =
      map.get(record.student_id) ??
      ({
        student_name: student.name,
        class_name: student.classes?.name ?? null,
        entries: 0,
      } satisfies TahfidzExportRow)
    row.entries += 1
    map.set(record.student_id, row)
  }

  return [...map.values()].sort(
    (a, b) => a.class_name?.localeCompare(b.class_name ?? '') || a.student_name.localeCompare(b.student_name),
  )
}

interface DapodikRecord {
  registration_code: string
  nisn: string | null
  nik: string | null
  name: string
  gender: 'L' | 'P' | null
  birth_place: string | null
  birth_date: string | null
  religion: string | null
  address: string | null
  kk_number: string | null
  guardian_name: string | null
  phone: string | null
  classes: { name: string } | { name: string }[] | null
}

/** Roster santri aktif untuk ekspor Dapodik/EMIS (mengikuti filter kelas). */
export async function fetchDapodikExportRows(
  filters: ReportFilters,
): Promise<DapodikExportRow[]> {
  const records = await fetchAllPages<DapodikRecord>((from, to) => {
    let query = supabase
      .from('students')
      .select(
        'registration_code, nisn, nik, name, gender, birth_place, birth_date, religion, address, kk_number, guardian_name, phone, class_id, classes!students_class_id_fkey(name)',
      )
      .is('deleted_at', null)
      .eq('status', 'active')
      .order('name')
    if (filters.classIds.length > 0) query = query.in('class_id', filters.classIds)
    return query.range(from, to) as unknown as PromiseLike<PageResult<DapodikRecord>>
  })

  return records
    .map((record) => {
      const klass = Array.isArray(record.classes) ? record.classes[0] ?? null : record.classes
      return {
        registration_code: record.registration_code,
        nisn: record.nisn,
        nik: record.nik,
        name: record.name,
        gender: record.gender,
        birth_place: record.birth_place,
        birth_date: record.birth_date,
        religion: record.religion,
        address: record.address,
        class_name: klass?.name ?? null,
        kk_number: record.kk_number,
        guardian_name: record.guardian_name,
        phone: record.phone,
      } satisfies DapodikExportRow
    })
    .sort(
      (a, b) =>
        (a.class_name ?? '').localeCompare(b.class_name ?? '') || a.name.localeCompare(b.name),
    )
}
