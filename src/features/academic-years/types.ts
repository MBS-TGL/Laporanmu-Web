export type Semester = 'Odd' | 'Even'

/** Urutan tabel tahun ajaran; satu sumber untuk tabel dan kartu ponsel. */
export type YearSort = 'name_asc' | 'name_desc' | 'start_desc' | 'start_asc' | 'end_desc' | 'end_asc'

export const YEAR_SORT_OPTIONS: { value: YearSort; label: string }[] = [
  { value: 'name_asc', label: 'Nama A–Z' },
  { value: 'name_desc', label: 'Nama Z–A' },
  { value: 'start_desc', label: 'Mulai terbaru' },
  { value: 'start_asc', label: 'Mulai terlama' },
  { value: 'end_desc', label: 'Selesai terbaru' },
  { value: 'end_asc', label: 'Selesai terlama' },
]

export interface AcademicYear {
  id: string
  name: string
  semester: Semester | null
  start_date: string | null
  end_date: string | null
  is_active: boolean | null
  is_locked: boolean | null
  locked_at?: string | null
  locked_by?: string | null
  curriculum: string | null
  description: string | null
  notes: string | null
  deleted_at: string | null
  created_at?: string
}

export interface YearFormValues {
  name: string
  semester: Semester
  start_date?: string
  end_date?: string
  curriculum?: string
  description?: string
  notes?: string
  makeActive?: boolean
}

export interface AcademicYearFilters {
  search?: string
  page: number
  pageSize: number
}

/** Baris time_slots (0031) — slot jam KBM per tahun ajaran */
export interface TimeSlot {
  id: string
  academic_year_id: string
  name: string
  start_time: string
  end_time: string
  sort_order: number
  is_break: boolean
  deleted_at: string | null
  created_at?: string
}

export interface SlotFormValues {
  name: string
  start_time: string
  end_time: string
  sort_order: number
  is_break: boolean
}

/** Baris rooms (0036) — master ruangan KBM */
export interface Room {
  id: string
  name: string
  code: string | null
  capacity: number | null
  notes: string | null
  is_active: boolean
  deleted_at: string | null
  created_at?: string
}

export interface RoomFormValues {
  name: string
  code?: string
  capacity?: number
  notes?: string
  is_active: boolean
}
