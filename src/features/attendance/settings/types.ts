/**
 * Tipe pengaturan presensi (migrasi 0111).
 *
 * `student_attendance` (bulanan) tetap sumber absensi harian. Event di sini
 * adalah log mentah untuk monitoring & sinkronisasi, bukan sumber kedua.
 */

export type QrCategory = 'dashboard' | 'gate' | 'dorm' | 'class' | 'other'
export type AttendanceEventMode = 'qr' | 'face' | 'manual' | 'machine'
export type AttendanceEventStatus = 'present' | 'late' | 'early_leave' | 'unknown'

export const QR_CATEGORY_LABEL: Record<QrCategory, string> = {
  dashboard: 'Dashboard',
  gate: 'Gerbang',
  dorm: 'Asrama',
  class: 'Kelas',
  other: 'Lainnya',
}

export interface AttendanceSettings {
  entity_id: string
  face_enabled: boolean
  qr_enabled: boolean
  face_mode: 'fast' | 'secure'
  qr_ttl_seconds: number
  updated_at: string
}

export interface QrPoint {
  id: string
  entity_id: string
  name: string
  category: QrCategory
  latitude: number | null
  longitude: number | null
  radius_m: number
  min_return_minutes: number
  wa_guardian: boolean
  wa_parent: boolean
  is_active: boolean
  deleted_at: string | null
  created_at?: string
}

export interface QrPointFormValues {
  name: string
  category: QrCategory
  latitude: number | null
  longitude: number | null
  radius_m: number
  min_return_minutes: number
  wa_guardian: boolean
  wa_parent: boolean
  is_active: boolean
}

export interface AttendanceShift {
  id: string
  entity_id: string
  name: string
  mon_thu_late: string | null
  mon_thu_early: string | null
  fri_late: string | null
  fri_early: string | null
  sat_sun_late: string | null
  sat_sun_early: string | null
  is_active: boolean
  deleted_at: string | null
  created_at?: string
}

export interface AttendanceShiftFormValues {
  name: string
  mon_thu_late: string | null
  mon_thu_early: string | null
  fri_late: string | null
  fri_early: string | null
  sat_sun_late: string | null
  sat_sun_early: string | null
  is_active: boolean
}

export interface AttendanceMonitorRow {
  student_id: string
  nis: string | null
  name: string
  class_name: string | null
  scans: number
  first_scan: string | null
  last_scan: string | null
  late_count: number
  status: 'present' | 'absent'
}

/** Kebijakan retensi template biometrik per entity (0115). */
export interface BiometricRetention {
  entity_id: string
  retention_days: number
  auto_delete: boolean
  updated_at: string
}
