export type CurriculumKind = 'silabus' | 'atp' | 'modul_ajar' | 'lainnya'

export const CURRICULUM_KIND_LABEL: Record<CurriculumKind, string> = {
  silabus: 'Silabus',
  atp: 'ATP',
  modul_ajar: 'Modul Ajar',
  lainnya: 'Lainnya',
}

export interface CurriculumDoc {
  id: string
  subject_id: string | null
  kind: CurriculumKind
  grade: string | null
  title: string
  description: string | null
  file_url: string | null
  issued_at: string | null
  subjects?: { id: string; name: string } | null
}

export interface CurriculumDocFormValues {
  subject_id?: string
  kind: CurriculumKind
  grade?: string
  title: string
  description?: string
  file_url?: string
  issued_at?: string
}

export type SupervisionStatus = 'planned' | 'done' | 'follow_up'

export const SUPERVISION_STATUS_LABEL: Record<SupervisionStatus, string> = {
  planned: 'Direncanakan',
  done: 'Selesai',
  follow_up: 'Tindak Lanjut',
}

export interface Supervision {
  id: string
  supervisor_id: string | null
  employee_id: string
  scheduled_at: string
  score: number | null
  findings: string | null
  follow_up: string | null
  status: SupervisionStatus
  supervisor?: { id: string; name: string } | null
  employee?: { id: string; name: string } | null
}

export interface SupervisionFormValues {
  supervisor_id?: string
  employee_id: string
  scheduled_at: string
  score?: number
  findings?: string
  follow_up?: string
  status: SupervisionStatus
}

// ─── LMS: materi & tugas (0132) ─────────────────────────────────────────────
export type LmsKind = 'materi' | 'tugas' | 'referensi'

export const LMS_KIND_LABEL: Record<LmsKind, string> = {
  materi: 'Materi',
  tugas: 'Tugas',
  referensi: 'Referensi',
}

export interface LmsMaterial {
  id: string
  title: string
  description: string | null
  file_url: string | null
  kind: LmsKind
  published_at: string
  due_at: string | null
  class_id: string | null
  subject_id: string | null
  classes?: { name: string } | null
  subjects?: { name: string } | null
}

export interface LmsMaterialFormValues {
  title: string
  description?: string
  file_url?: string
  kind: LmsKind
  published_at?: string
  due_at?: string
  class_id?: string
  subject_id?: string
}

export interface LmsSubmission {
  id: string
  material_id: string
  student_id: string
  file_url: string
  note: string | null
  status: 'submitted' | 'graded'
  score: number | null
  submitted_at: string
  material?: { title: string } | null
  student?: { name: string; classes?: { name: string } | null } | null
}
