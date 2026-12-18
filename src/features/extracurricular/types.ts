export interface Activity {
  id: string
  name: string
  icon?: string | null
  coach_employee_id: string | null
  schedule: string | null
  place: string | null
  description: string | null
  deleted_at: string | null
  created_at?: string
  updated_at?: string
  employees?: { id: string; name: string } | null
  /** hasil embed count PostgREST: [{ count: n }] */
  members?: { count: number }[]
}

export interface ActivityMember {
  id: string
  ekskul_id: string
  student_id: string
  role: string
  /** Predikat ekstrakurikuler A-D; null = belum dinilai. */
  predicate?: string | null
  /** Deskripsi capaian ekstrakurikuler anggota. */
  note?: string | null
  joined_at: string
  deleted_at: string | null
  students?: {
    id: string
    name: string
    registration_code: string
    nis?: string | null
    phone: string | null
    photo_url?: string | null
    status: string
    classes?: { name: string } | null
  } | null
}

/** Ringkasan santri untuk tambah anggota per kelas. */
export interface StudentBrief {
  id: string
  name: string
  registration_code: string
  classes?: { name: string } | null
}

// Reuse status presensi santri (H/S/I/A/P) — pola reuse lintas feature halaqah
import type { AttendanceStatus } from '../attendance/types'

export interface ActivityFormValues {
  name: string
  icon?: string
  coach_employee_id?: string
  schedule?: string
  place?: string
  description?: string
}

// ─── Presensi bulanan (format days sama dengan student_attendance) ─────────

export type ActivityAttendanceDays = Record<string, AttendanceStatus>

export interface ActivityAttendanceRow {
  id: string
  ekskul_id: string
  student_id: string
  year: number
  month: number
  days: ActivityAttendanceDays
  notes: string | null
}

export interface ActivityAttendanceUpsert {
  ekskul_id: string
  student_id: string
  year: number
  month: number
  days: ActivityAttendanceDays
  notes: string | null
  updated_by: string | null
}
