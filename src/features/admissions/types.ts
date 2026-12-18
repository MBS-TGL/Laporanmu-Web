export type AdmissionStage =
  | 'registered'
  | 'selection'
  | 'accepted'
  | 'rejected'
  | 'enrolled'

export interface Admission {
  id: string
  registration_number: string
  full_name: string
  gender: 'L' | 'P' | null
  birth_place: string | null
  birth_date: string | null
  origin_school: string | null
  target_grade: string | null
  parent_name: string | null
  parent_phone: string | null
  address: string | null
  stage: AdmissionStage
  notes: string | null
  batch: string | null
  recheck_docs: Record<string, boolean> | null
  recheck_fee_paid: boolean | null
  recheck_completed_at: string | null
  converted_student_id: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export interface AdmissionFilters {
  search?: string
  stage?: AdmissionStage
  archived?: boolean
}

export interface ConversionInput {
  admissionId: string
  classId: string
  registrationCode?: string
}

export type AdmissionTestType = 'tes' | 'wawancara'
export type AdmissionTestStatus = 'pending' | 'present' | 'absent' | 'rescheduled'

export interface AdmissionTest {
  id: string
  admission_id: string
  test_type: AdmissionTestType
  scheduled_date: string
  status: AdmissionTestStatus
  score: number | null
  note: string | null
}

export interface AdmissionTestUpsert {
  id?: string
  admission_id: string
  test_type: AdmissionTestType
  scheduled_date: string
  status: AdmissionTestStatus
  score: number | null
  note: string | null
}

export const TEST_TYPE_LABEL: Record<AdmissionTestType, string> = {
  tes: 'Tes Tulis',
  wawancara: 'Wawancara',
}

export const TEST_STATUS_META: Record<
  AdmissionTestStatus,
  { label: string; color: string }
> = {
  pending: { label: 'Terjadwal', color: 'default' },
  present: { label: 'Hadir', color: 'green' },
  absent: { label: 'Tidak Hadir', color: 'red' },
  rescheduled: { label: 'Reschedule', color: 'orange' },
}

export const RECHECK_DOCS = [
  { key: 'kk', label: 'Kartu Keluarga' },
  { key: 'akta', label: 'Akta Kelahiran' },
  { key: 'ijazah', label: 'Ijazah / SKL' },
  { key: 'foto', label: 'Pas Foto' },
] as const

export type RecheckDocKey = (typeof RECHECK_DOCS)[number]['key']

export type StageColor = 'blue' | 'cyan' | 'green' | 'red' | 'purple' | 'default'

export const STAGE_META: Record<AdmissionStage, { label: string; color: StageColor }> = {
  registered: { label: 'Baru', color: 'blue' },
  selection: { label: 'Seleksi', color: 'cyan' },
  accepted: { label: 'Diterima', color: 'green' },
  rejected: { label: 'Ditolak', color: 'red' },
  enrolled: { label: 'Daftar Ulang', color: 'purple' },
}

/** Metadata aman untuk nilai enum lama/baru yang belum dikenal UI. */
export function stageMeta(stage: string | null | undefined): { label: string; color: StageColor } {
  if (stage && stage in STAGE_META) return STAGE_META[stage as AdmissionStage]
  return { label: stage || 'Tidak diketahui', color: 'default' }
}
