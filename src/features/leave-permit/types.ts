export type PermitStatus = 'issued' | 'departed' | 'returned' | 'overdue' | 'cancelled'

export interface PermitStudentBriefInfo {
  name: string
  registration_code: string
  phone?: string | null
  classes?: { id: string; name: string } | null
}

export interface LeavePermit {
  id: string
  student_id: string
  phone: string | null
  destination: string
  purpose: string
  leave_date: string
  return_deadline: string
  status: PermitStatus
  issued_by: string | null
  gate_log_id: string | null
  created_at?: string
  updated_at?: string
  student?: PermitStudentBriefInfo | null
  issuer?: { name: string } | null
}

export interface PermitFormValues {
  student_id: string
  phone?: string
  destination: string
  purpose: string
  leave_date: string
  return_date: string
  return_time: string
}

export interface PermitStudentBrief {
  id: string
  name: string
  registration_code: string
  phone: string | null
  classes?: { id: string; name: string } | null
}

/** Baris izin siap simpan untuk terbitkan massal (pulang massal / impor) */
export interface PermitBulkRow {
  student_id: string
  phone: string | null
  destination: string
  purpose: string
  leave_date: string
  return_deadline: string
}

/** Payload satu baris hasil validasi impor (deadline dihitung api) */
export interface PermitImportRowPayload {
  student_id: string
  phone: string | null
  destination: string
  purpose: string
  leave_date: string
  return_date: string
  return_time: string
}

// ─── Kunjungan & Penjemputan (F2) ────────────────────────────────────────────

export type VisitStatus = 'planned' | 'approved' | 'checked_in' | 'completed' | 'cancelled'

export const VISIT_STATUS_META: Record<VisitStatus, { label: string; color: string }> = {
  planned: { label: 'Rencana', color: 'default' },
  approved: { label: 'Disetujui', color: 'blue' },
  checked_in: { label: 'Hadir', color: 'cyan' },
  completed: { label: 'Selesai', color: 'green' },
  cancelled: { label: 'Dibatalkan', color: 'red' },
}

export interface Visit {
  id: string
  student_id: string
  visitor_name: string
  relation: string
  planned_at: string
  status: VisitStatus
  officer_id: string | null
  note: string | null
  created_at?: string
  student?: PermitStudentBriefInfo | null
}

export interface VisitFormValues {
  student_id: string
  visitor_name: string
  relation: string
  planned_at: string
  note?: string
}

export type PickupStatus = 'pending' | 'validated' | 'returned' | 'cancelled'

export const PICKUP_STATUS_META: Record<PickupStatus, { label: string; color: string }> = {
  pending: { label: 'Menunggu Validasi', color: 'gold' },
  validated: { label: 'Tervalidasi', color: 'blue' },
  returned: { label: 'Kembali', color: 'green' },
  cancelled: { label: 'Dibatalkan', color: 'red' },
}

export interface PickupPermitBrief {
  id: string
  destination: string
  purpose: string
  leave_date: string
  return_deadline: string
  status: PermitStatus
}

export interface Pickup {
  id: string
  student_id: string
  leave_permit_id: string | null
  picker_name: string
  picker_relation: string
  picker_id_number: string
  proof_url: string | null
  out_at: string
  back_at: string | null
  status: PickupStatus
  validated_by: string | null
  validated_at: string | null
  note: string | null
  created_at?: string
  student?: PermitStudentBriefInfo | null
  permit?: PickupPermitBrief | null
}

export interface PickupFormValues {
  student_id: string
  leave_permit_id?: string
  picker_name: string
  picker_relation: string
  picker_id_number: string
  proof_url?: string
  out_at: string
  note?: string
}
