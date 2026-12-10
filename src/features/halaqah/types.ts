import type { AttendanceStatus } from '../attendance/types'
import type { WafaLevel } from '../students/types'
import type { AssessmentGrade } from './assessmentPredicate'

export interface HalaqahGroup {
  id: string
  name: string
  musyrif_id: string | null
  gender: 'L' | 'P' | null
  place: string | null
  schedule: string | null
  capacity: number
  notes: string | null
  deleted_at: string | null
  created_at?: string
  updated_at?: string
  employees?: { id: string; name: string } | null
  /**
   * Embed baris `halaqah_members` (peran + deleted_at) supaya jumlah anggota
   * dan pengurus dihitung di klien. Menggantikan agregat `count` yang tidak
   * bisa memfilter peran dan ikut menghitung baris terhapus.
   */
  members?: { role: HalaqahMemberRole; deleted_at: string | null }[]
}

export interface HalaqahMember {
  id: string
  group_id: string
  student_id: string
  /** Peran dalam kelompok; semua role tetap anggota aktif (presensi & prestasi). */
  role: HalaqahMemberRole
  joined_at: string
  deleted_at: string | null
  students?: {
    id: string
    name: string
    registration_code: string
    wafa_level?: WafaLevel | null
    classes?: { name: string } | null
  } | null
}

/** Peran anggota kelompok. `student` = anggota biasa. */
export type HalaqahMemberRole = 'student' | 'mudabbir' | 'munaqosyah'

export const HALAQAH_ROLE_LABEL: Record<HalaqahMemberRole, string> = {
  student: 'Anggota',
  mudabbir: 'Mentor Mudabbir',
  munaqosyah: 'Mentor Munaqosyah',
}

export interface HalaqahFormValues {
  name: string
  musyrif_id?: string
  gender?: 'L' | 'P'
  place?: string
  schedule?: string
  capacity: number
  notes?: string
}

// ─── Presensi halaqah ────────────────────────────────────────────────────────

/** Sesi halaqah — paritas V1: Mengaji Wafa & Tahfidz. */
export type HalaqahSession = 'mengaji' | 'tahfidz'

/** jsonb days: { "1": "H", "2": "S", ... } — key hari tanpa status dihapus. */
export type HalaqahAttendanceDays = Record<string, AttendanceStatus>

export interface HalaqahAttendanceRow {
  id: string
  group_id: string
  student_id: string
  session: HalaqahSession
  year: number
  month: number
  days: HalaqahAttendanceDays
  notes: string | null
  updated_at?: string
}

export interface HalaqahAttendanceUpsert {
  group_id: string
  student_id: string
  session: HalaqahSession
  year: number
  month: number
  days: HalaqahAttendanceDays
  notes: string | null
  updated_by: string | null
}

// ─── Setoran hafalan (tahfidz) ───────────────────────────────────────────────

export type TahfidzKind = 'ziyadah' | 'murojaah'
export type TahfidzQuality = 'excellent' | 'good' | 'needs_work'

/** Label + warna jenis setoran. Sumber tunggal untuk tabel, ekspor, dan form. */
export const KIND_META: Record<string, { label: string; color: string }> = {
  ziyadah: { label: 'Ziyadah', color: 'green' },
  murojaah: { label: 'Murojaah', color: 'blue' },
}

/** Label + warna mutu setoran (sumber tunggal form & tabel). */
export const QUALITY_META: Record<TahfidzQuality, { label: string; color: string }> = {
  excellent: { label: 'Sangat Baik', color: 'green' },
  good: { label: 'Baik', color: 'blue' },
  needs_work: { label: 'Perlu Perbaikan', color: 'orange' },
}

export interface TahfidzRecord {
  id: string
  student_id: string
  employee_id: string | null
  kind: TahfidzKind
  surah: string
  /** Nomor surah (1..114) — kunci katalog `quran_surahs`. Null untuk baris lama. */
  surah_number: number | null
  from_ayat: number | null
  to_ayat: number | null
  quality: TahfidzQuality | null
  note: string | null
  recorded_at: string
  deleted_at: string | null
  created_at?: string
  updated_at?: string
  /** Paraf Buku Prestasi: guru yang memverifikasi, null = belum diparaf. */
  verified_by_employee?: string | null
  verified_at?: string | null
  verifier?: { id: string; name: string } | null
  student?: { id: string; name: string; registration_code: string } | null
  teacher?: { id: string; name: string } | null
}

export type TahfidzKindFilter = '' | TahfidzKind

export interface TahfidzFilters {
  search?: string
  kind?: TahfidzKindFilter
  quality?: TahfidzQuality | ''
  academicYearId?: string
  from?: string
  to?: string
  /** Scope musyrif: hanya setoran santri anggota kelompok guru tsb. */
  studentIds?: string[]
  page: number
  pageSize: number
}

export interface TahfidzFormValues {
  student_id: string
  kind: TahfidzKind
  surah: string
  surah_number: number
  from_ayat?: number
  to_ayat?: number
  quality?: TahfidzQuality
  employee_id?: string
  note?: string
  recorded_at: string
}

export interface TahfidzStats {
  total: number
  ziyadah: number
  murojaah: number
  week: number
}

// ─── Penilaian sumatif halaqah per surat ────────────────────────────────────

/** Satu surat yang dinilai dalam satu periode penilaian. */
export interface HalaqahAssessmentItem {
  id: string
  assessment_id: string
  surah_number: number
  ayat_from: number | null
  ayat_to: number | null
  ayat_total: number
  ayat_wrong: number
  makharijul: AssessmentGrade | null
  tajwid_grade: AssessmentGrade | null
  is_repeated: boolean
  note: string | null
  sort_order: number
}

/** Kepala penilaian: satu santri, satu semester, satu tahun ajaran. */
export interface HalaqahAssessment {
  id: string
  academic_year_id: string
  semester: 1 | 2
  group_id: string | null
  class_id: string | null
  student_id: string
  employee_id: string | null
  tajwid_total: number | null
  tajwid_correct: number | null
  tajwid_material: string | null
  adab_comment: string | null
  tafhizh_comment: string | null
  tajwid_comment: string | null
  tasmi_note: string | null
  narrator_name: string | null
  finalized_at: string | null
  finalized_by: string | null
  items?: HalaqahAssessmentItem[]
  student?: {
    id: string
    name: string
    registration_code: string
    nisn?: string | null
    classes?: { name: string } | null
  } | null
  group?: { id: string; name: string } | null
  teacher?: { id: string; name: string } | null
}

export interface HalaqahAssessmentFilters {
  /**
   * Wajib. Penilaian bersifat per semester PER TAHUN; tanpa tahun, query akan
   * mencampur penilaian tahun lain. Pemanggil yang tidak punya tahun tidak
   * boleh memanggil ini sama sekali.
   */
  academicYearId: string
  semester: 1 | 2
  groupId?: string
  /** Scope musyrif / daftar santri satu layar. Array kosong = tidak ada data. */
  studentIds?: string[]
}

/** Baris item yang dikirim klien; id diisi saat sudah tersimpan. */
export type HalaqahAssessmentItemDraft = Omit<HalaqahAssessmentItem, 'id' | 'assessment_id'> & {
  id?: string
}

/** Satu payload simpan: kepala + seluruh item, ditulis ulang sebagai satu set. */
export interface HalaqahAssessmentDraft {
  id?: string
  student_id: string
  academic_year_id: string
  semester: 1 | 2
  group_id: string | null
  class_id: string | null
  employee_id: string | null
  tajwid_total: number | null
  tajwid_correct: number | null
  tajwid_material: string | null
  adab_comment: string | null
  tafhizh_comment: string | null
  tajwid_comment: string | null
  tasmi_note: string | null
  narrator_name: string | null
  items: HalaqahAssessmentItemDraft[]
}

/** Status baris di daftar: belum ada, draft, atau final. */
export type AssessmentStatus = 'empty' | 'draft' | 'done'

/** Satu baris daftar: santri + penilaian (bila sudah ada). */
export interface AssessmentRow {
  student: {
    id: string
    name: string
    registration_code: string
    class_name: string | null
    group_name: string | null
  }
  assessment: HalaqahAssessment | null
  status: AssessmentStatus
}
