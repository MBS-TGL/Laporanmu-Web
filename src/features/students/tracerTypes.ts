import type { SchoolLevel } from '../../shared/utils/schoolLevel'

export type AlumniStatus =
  | 'studying'
  | 'schooling'
  | 'working'
  | 'entrepreneur'
  | 'job_seeking'
  | 'unknown'

export const ALUMNI_STATUS_META: Record<
  AlumniStatus,
  { label: string; color: string }
> = {
  studying: { label: 'Kuliah', color: 'blue' },
  schooling: { label: 'Lanjut sekolah', color: 'cyan' },
  working: { label: 'Bekerja', color: 'green' },
  entrepreneur: { label: 'Wirausaha', color: 'purple' },
  job_seeking: { label: 'Mencari kerja', color: 'orange' },
  unknown: { label: 'Belum diketahui', color: 'default' },
}

export const ALUMNI_STATUS_OPTIONS = (
  Object.keys(ALUMNI_STATUS_META) as AlumniStatus[]
)
  .filter((key) => key !== 'unknown')
  .map((key) => ({ value: key, label: ALUMNI_STATUS_META[key].label }))

/**
 * Opsi kegiatan yang masuk akal untuk jenjang. Alumni SMP belum kuliah,
 * alumni SMA tidak "lanjut sekolah" lagi. Tanpa jenjang, tampilkan semua.
 */
export function alumniStatusOptions(level?: SchoolLevel | null) {
  const allowed: AlumniStatus[] =
    level === 'SMP'
      ? ['schooling', 'working', 'entrepreneur', 'job_seeking']
      : level === 'SMA'
        ? ['studying', 'working', 'entrepreneur', 'job_seeking']
        : (Object.keys(ALUMNI_STATUS_META) as AlumniStatus[]).filter(
            (key) => key !== 'unknown',
          )
  return allowed.map((key) => ({ value: key, label: ALUMNI_STATUS_META[key].label }))
}

/** Baris `alumni_profiles` (migrasi 0104). */
export interface AlumniProfile {
  id: string
  student_id: string
  graduation_year: number | null
  current_status: AlumniStatus
  institution: string | null
  program: string | null
  city: string | null
  phone: string | null
  email: string | null
  note: string | null
  verified_at: string | null
  deleted_at: string | null
  created_at?: string
  students?: { id: string; name: string; registration_code: string; nisn: string | null } | null
}

export interface AlumniProfileFormValues {
  current_status: AlumniStatus
  graduation_year?: number | null
  institution?: string
  program?: string
  city?: string
  phone?: string
  email?: string
  note?: string
}

/** Satu baris daftar Tracer: santri lulus beserta profil dan jenjangnya. */
export interface ProfileRow {
  student: {
    id: string
    name: string
    registration_code: string
    nisn: string | null
    graduation_year: number | null
    level: SchoolLevel | null
  }
  profile: AlumniProfile | null
}

export type TracerQuestionType = 'teks' | 'pilihan' | 'skala'

export interface TracerQuestion {
  id: string
  text: string
  type: TracerQuestionType
  options?: { key: string; text: string }[]
  max?: number
}

/** Baris `tracer_campaigns` (0104). Token hanya hash; mentah tidak pernah disimpan. */
export interface TracerCampaign {
  id: string
  title: string
  graduation_year: number
  /** Null untuk kampanye lama sebelum migrasi 0170. */
  level: SchoolLevel | null
  questions: TracerQuestion[]
  token_prefix: string | null
  token_expires_at: string | null
  is_published: boolean
  published_at: string | null
  deleted_at: string | null
  created_at?: string
}

export interface TracerSummaryRow {
  graduation_year: number | null
  level?: SchoolLevel | null
  total_alumni: number
  total_submitted: number
  studying: number
  schooling?: number
  working: number
  entrepreneur: number
  job_seeking: number
  unknown_count: number
}

export interface TracerStartResult {
  status: 'in_progress' | 'submitted'
  student_name?: string
  campaign_title?: string
  graduation_year?: number
  level?: SchoolLevel | null
  answers?: Record<string, unknown>
  questions?: TracerQuestion[]
}

const STATUS_TEXT: Record<AlumniStatus, string> = {
  studying: 'Kuliah',
  schooling: 'Lanjut sekolah (SMA/SMK)',
  working: 'Bekerja',
  entrepreneur: 'Wirausaha',
  job_seeking: 'Mencari kerja',
  unknown: 'Belum diketahui',
}

/**
 * Pertanyaan bawaan kampanye tracer. Jenjang SMA memakai status kuliah/kerja;
 * jenjang SMP memakai status lanjut sekolah karena "Kuliah" belum relevan.
 */
export function tracerQuestionsForLevel(level: SchoolLevel | null): TracerQuestion[] {
  const statusKeys: AlumniStatus[] =
    level === 'SMP'
      ? ['schooling', 'working', 'entrepreneur', 'job_seeking']
      : ['studying', 'working', 'entrepreneur', 'job_seeking']

  return [
    {
      id: 'current_status',
      text: 'Apa kegiatannya saat ini?',
      type: 'pilihan',
      options: statusKeys.map((key) => ({ key, text: STATUS_TEXT[key] })),
    },
    {
      id: 'institution',
      text:
        level === 'SMP'
          ? 'Nama sekolah lanjutan atau tempat kerja'
          : 'Nama kampus atau tempat kerja',
      type: 'teks',
    },
    { id: 'program', text: 'Program studi atau bidang pekerjaan', type: 'teks' },
    { id: 'city', text: 'Kota domisili sekarang', type: 'teks' },
    { id: 'phone', text: 'Nomor WhatsApp aktif', type: 'teks' },
    { id: 'note', text: 'Pesan untuk almamater (opsional)', type: 'teks' },
  ]
}

/** Pertanyaan bawaan lama (jenjang SMA) untuk pemanggil yang belum memilih level. */
export const DEFAULT_TRACER_QUESTIONS: TracerQuestion[] = tracerQuestionsForLevel('SMA')
