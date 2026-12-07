import { supabase } from '../../../lib/supabase'
import { softDelete } from '../../../shared/api/crud'
import { logAudit } from '../../../shared/utils/auditLogger'
import type {
  AttendanceMonitorRow,
  AttendanceSettings,
  AttendanceShift,
  AttendanceShiftFormValues,
  QrPoint,
  QrPointFormValues,
} from './types'

/**
 * Bentuk error PostgREST bukan `instanceof Error` biasa (supabase-js membawa
 * salinannya sendiri), jadi `err instanceof Error ? err.message : fallback`
 * menelan pesan asli. Pesan inilah yang menjelaskan penyebab 404/42501.
 */
function rpcError(error: { message?: string; code?: string; hint?: string } | null): string {
  if (!error) return 'Gagal memanggil server'
  const detail = [error.message, error.code ? `(${error.code})` : null, error.hint]
    .filter(Boolean)
    .join(' ')
  return detail || 'Gagal memanggil server'
}

// ─── Settings ──────────────────────────────────────────────────────────────

export async function fetchAttendanceSettings(): Promise<AttendanceSettings | null> {
  const { data, error } = await supabase
    .from('attendance_settings')
    .select('entity_id, face_enabled, qr_enabled, face_mode, qr_ttl_seconds, updated_at')
    .maybeSingle()
  if (error) throw error
  return (data as AttendanceSettings | null) ?? null
}

export async function saveAttendanceSettings(
  values: {
    face_enabled: boolean
    qr_enabled: boolean
    face_mode: 'fast' | 'secure'
    qr_ttl_seconds: number
  },
  entityId: string,
): Promise<AttendanceSettings> {
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data, error } = await supabase
    .from('attendance_settings')
    .upsert(
      {
        entity_id: entityId,
        ...values,
        updated_by: user?.id ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'entity_id' },
    )
    .select('entity_id, face_enabled, qr_enabled, face_mode, qr_ttl_seconds, updated_at')
    .single()
  if (error) throw error
  void logAudit({
    action: 'UPDATE',
    source: 'OPERATIONAL',
    tableName: 'attendance_settings',
    recordId: entityId,
    newData: values,
  })
  return data as AttendanceSettings
}

// ─── Titik QR ──────────────────────────────────────────────────────────────

export async function fetchQrPoints(): Promise<QrPoint[]> {
  const { data, error } = await supabase
    .from('attendance_qr_points')
    .select('*')
    .is('deleted_at', null)
    .order('category')
    .order('name')
  if (error) throw error
  return (data ?? []) as QrPoint[]
}

export async function createQrPoint(values: QrPointFormValues): Promise<QrPoint> {
  const { data, error } = await supabase.from('attendance_qr_points').insert(values).select('*').single()
  if (error) throw error
  void logAudit({
    action: 'INSERT',
    source: 'OPERATIONAL',
    tableName: 'attendance_qr_points',
    recordId: data.id,
    newData: data,
  })
  return data as QrPoint
}

export async function updateQrPoint(id: string, values: QrPointFormValues): Promise<QrPoint> {
  const { data, error } = await supabase
    .from('attendance_qr_points')
    .update(values)
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  void logAudit({
    action: 'UPDATE',
    source: 'OPERATIONAL',
    tableName: 'attendance_qr_points',
    recordId: id,
    newData: values,
  })
  return data as QrPoint
}

export async function deleteQrPoint(id: string): Promise<void> {
  await softDelete('attendance_qr_points', id)
  void logAudit({
    action: 'DELETE',
    source: 'OPERATIONAL',
    tableName: 'attendance_qr_points',
    recordId: id,
    newData: null,
  })
}

/** Terbitkan token QR dinamis untuk satu titik. */
export async function issueQrToken(pointId: string): Promise<{ token: string; expires_at: string; ttl: number }> {
  // Tanpa id yang sah, RPC dipanggil tanpa argumen dan PostgREST menjawab 404
  // PGRST202 ("Could not find the function … without parameters"), yang mudah
  // disalahartikan sebagai fungsi belum dimigrasikan.
  if (!pointId) throw new Error('Titik QR tidak valid — muat ulang daftar titik lalu coba lagi')
  const { data, error } = await supabase.rpc('issue_qr_token', { p_point_id: pointId })
  if (error) throw new Error(rpcError(error))
  return data as { token: string; expires_at: string; ttl: number }
}

/** Catat scan QR santri. Token, koordinat, jeda, dan identitas santri divalidasi di DB. */
export async function scanAttendanceQr(payload: {
  token: string
  latitude: number | null
  longitude: number | null
  studentId: string
}): Promise<{
  ok: boolean
  event_id: string
  status: string
  /** 'in' = scan pertama hari itu di titik ini, 'out' = scan berikutnya (pulang) */
  direction: 'in' | 'out'
  /** 'marked' = sel kosong diisi H, 'kept' = sudah diisi guru, 'no_class' = tanpa kelas */
  attendance: 'marked' | 'kept' | 'no_class'
}> {
  const { data, error } = await supabase.rpc('scan_attendance_qr', {
    p_token: payload.token,
    p_lat: payload.latitude,
    p_lng: payload.longitude,
    p_student_id: payload.studentId,
  })
  if (error) throw new Error(rpcError(error))
  return data as {
    ok: boolean
    event_id: string
    status: string
    direction: 'in' | 'out'
    attendance: 'marked' | 'kept' | 'no_class'
  }
}

/** Isi sel kosong pada absensi harian dari event QR tanggal tertentu. */
export async function syncAttendanceEvents(date: string): Promise<number> {
  const { data, error } = await supabase.rpc('sync_attendance_events', { p_date: date })
  if (error) throw error
  return typeof data === 'number' ? data : 0
}

// ─── Shift ─────────────────────────────────────────────────────────────────

export async function fetchShifts(): Promise<AttendanceShift[]> {
  const { data, error } = await supabase
    .from('attendance_shifts')
    .select('*')
    .is('deleted_at', null)
    .order('created_at')
  if (error) throw error
  return (data ?? []) as AttendanceShift[]
}

export async function createShift(values: AttendanceShiftFormValues): Promise<AttendanceShift> {
  const { data, error } = await supabase.from('attendance_shifts').insert(values).select('*').single()
  if (error) throw error
  return data as AttendanceShift
}

export async function updateShift(id: string, values: AttendanceShiftFormValues): Promise<AttendanceShift> {
  const { data, error } = await supabase
    .from('attendance_shifts')
    .update(values)
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data as AttendanceShift
}

export async function deleteShift(id: string): Promise<void> {
  await softDelete('attendance_shifts', id)
}

// ─── Monitoring ────────────────────────────────────────────────────────────

export async function fetchAttendanceMonitor(params: {
  from: string
  to: string
  classId?: string | null
}): Promise<AttendanceMonitorRow[]> {
  const { data, error } = await supabase.rpc('attendance_monitor', {
    p_from: params.from,
    p_to: params.to,
    p_class_id: params.classId ?? null,
  })
  if (error) throw error
  return (data ?? []) as AttendanceMonitorRow[]
}

// ─── Biometrik (guardrail) ─────────────────────────────────────────────────

export interface BiometricConsent {
  id: string
  student_id: string
  guardian_name: string
  consent_at: string
  document_url: string | null
  revoked_at: string | null
  students?: {
    id: string
    name: string
    registration_code: string | null
    classes?: { name: string } | null
  } | null
}

export async function fetchConsents(): Promise<BiometricConsent[]> {
  const { data, error } = await supabase
    .from('biometric_consents')
    .select(
      'id, student_id, guardian_name, consent_at, document_url, revoked_at, students (id, name, registration_code, classes!students_class_id_fkey (name))',
    )
    .order('consent_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as BiometricConsent[]
}

export async function createConsent(values: {
  student_id: string
  guardian_name: string
  document_url: string | null
}): Promise<void> {
  // Lewat RPC, bukan INSERT langsung: 0116 mencabut hak tulis tabel agar
  // consent + audit tercatat dalam satu transaksi di server.
  const { error } = await supabase.rpc('record_biometric_consent', {
    p_student_id: values.student_id,
    p_guardian_name: values.guardian_name,
    p_document_url: values.document_url,
  })
  if (error) throw error
  void logAudit({
    action: 'INSERT',
    source: 'SECURITY',
    tableName: 'biometric_consents',
    recordId: values.student_id,
    newData: { guardian_name: values.guardian_name },
  })
}

/**
 * Cabut persetujuan lewat RPC, bukan dua UPDATE terpisah.
 * RPC `revoke_biometric_consent` mencabut consent DAN menghapus template dalam
 * satu transaksi; memisahkannya di klien membuat template bisa tertinggal bila
 * permintaan kedua gagal (data biometrik tetap ada tanpa izin).
 */
export async function revokeConsent(id: string): Promise<number> {
  const { data, error } = await supabase.rpc('revoke_biometric_consent', { p_consent_id: id })
  if (error) throw error
  const purged = typeof data === 'number' ? data : 0
  void logAudit({
    action: 'DELETE',
    source: 'SECURITY',
    tableName: 'biometric_consents',
    recordId: id,
    newData: { templates_deleted: purged },
  })
  return purged
}

export interface FaceTemplateRow {
  id: string
  student_id: string
  algorithm: string
  quality: number | null
  sample_count: number
  created_at: string
}

export async function fetchFaceTemplates(): Promise<FaceTemplateRow[]> {
  const { data, error } = await supabase
    .from('face_templates')
    .select('id, student_id, algorithm, quality, sample_count, created_at')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as FaceTemplateRow[]
}

// ─── Retensi biometrik (0115) ──────────────────────────────────────────────

export async function fetchBiometricRetention(): Promise<{
  retention_days: number
  auto_delete: boolean
} | null> {
  const { data, error } = await supabase
    .from('biometric_retention')
    .select('retention_days, auto_delete')
    .maybeSingle()
  if (error) throw error
  return data ?? null
}

export async function saveBiometricRetention(
  entityId: string,
  retentionDays: number,
): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const { error } = await supabase.from('biometric_retention').upsert(
    {
      entity_id: entityId,
      retention_days: retentionDays,
      updated_by: user?.id ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'entity_id' },
  )
  if (error) throw error
  void logAudit({
    action: 'UPDATE',
    source: 'SECURITY',
    tableName: 'biometric_retention',
    recordId: entityId,
    newData: { retention_days: retentionDays },
  })
}
