export type AlumniStatus = 'studying' | 'working' | 'entrepreneur' | 'job_seeking' | 'unknown'

export const ALUMNI_STATUS_META: Record<AlumniStatus, { label: string; color: string }> = {
  studying: { label: 'Kuliah', color: 'blue' },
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

/** Satu baris daftar Tracer: santri lulus beserta profilnya (bila ada). */
export interface ProfileRow {
  student: {
    id: string
    name: string
    registration_code: string
    nisn: string | null
    graduation_year: number | null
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
  total_alumni: number
  total_submitted: number
  studying: number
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
  answers?: Record<string, unknown>
  questions?: TracerQuestion[]
}

/**
 * Pertanyaan bawaan kampanye tracer. Ditaruh di file tipe (bukan `tracerApi`)
 * agar bisa diuji tanpa memuat klien Supabase.
 */
export const DEFAULT_TRACER_QUESTIONS: TracerQuestion[] = [
  {
    id: 'current_status',
    text: 'Apa kegiatannya saat ini?',
    type: 'pilihan',
    options: [
      { key: 'studying', text: 'Kuliah' },
      { key: 'working', text: 'Bekerja' },
      { key: 'entrepreneur', text: 'Wirausaha' },
      { key: 'job_seeking', text: 'Mencari kerja' },
    ],
  },
  { id: 'institution', text: 'Nama kampus atau tempat kerja', type: 'teks' },
  { id: 'program', text: 'Program studi atau bidang pekerjaan', type: 'teks' },
  { id: 'city', text: 'Kota domisili sekarang', type: 'teks' },
  { id: 'phone', text: 'Nomor WhatsApp aktif', type: 'teks' },
  { id: 'note', text: 'Pesan untuk almamater (opsional)', type: 'teks' },
]
